from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.models import record
from guide import coach as guide_coach
from guide import engine
from labs import tasks
from labs.catalog import ADAPTERS, LAB_MINUTES, TEMPLATES
from labs.models import Finding, LabInstance, ToolRun
from labs.scope import OutOfScope, check, scope_list
from learning.models import touch_activity
from llm import providers
from tutor.prompts import LEVEL
from llm.sse import sse_response


def lab_payload(lab: LabInstance) -> dict:
    return {
        "id": lab.id, "template": lab.template, "status": lab.status, "error": lab.error,
        "targets": [{**t, "host": t["name"], "url": f"http://{t['name']}:{t['port']}/"} for t in lab.targets],
        "scope": scope_list(lab), "expires_at": lab.expires_at, "created_at": lab.created_at,
        "mission": lab.mission, "has_terminal": bool(lab.workbench),
    }


def run_payload(r: ToolRun) -> dict:
    return {"id": r.id, "adapter": r.adapter, "args": r.args, "tier": r.tier, "status": r.status,
            "blocked_reason": r.blocked_reason, "proposed_by": r.proposed_by, "command": r.command,
            "output": r.output, "exit_code": r.exit_code, "created_at": r.created_at, "finished_at": r.finished_at}


class TemplateListView(APIView):
    def get(self, request):
        return Response([{"slug": k, **v} for k, v in TEMPLATES.items()])


class AdapterListView(APIView):
    def get(self, request):
        return Response([{"slug": k, **{f: v[f] for f in ("name", "tier", "phase", "summary", "explain", "args")}}
                         for k, v in ADAPTERS.items()])


class CurrentInstanceView(APIView):
    def get(self, request):
        lab = LabInstance.objects.filter(user=request.user, status__in=["starting", "running"]).first()
        if not lab:
            return Response({"detail": "No lab running."}, status=404)
        return Response(lab_payload(lab))


class InstanceCreateSerializer(serializers.Serializer):
    template = serializers.ChoiceField(choices=list(TEMPLATES))


class InstanceListView(APIView):
    def post(self, request):
        ser = InstanceCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            if LabInstance.objects.select_for_update().filter(user=request.user, status__in=["starting", "running"]).exists():
                return Response({"detail": "You already have a lab running. Stop it first."}, status=409)
            lab = LabInstance.objects.create(user=request.user, template=ser.validated_data["template"],
                                             expires_at=timezone.now() + timedelta(minutes=LAB_MINUTES))
        record(request.user, "lab.start", {"lab": lab.id, "template": lab.template})
        touch_activity(request.user)
        transaction.on_commit(lambda: tasks.start_lab.delay(lab.id))
        return Response(lab_payload(lab), status=201)


class InstanceDetailView(APIView):
    def delete(self, request, pk):
        lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
        record(request.user, "lab.stop", {"lab": lab.id})
        tasks.stop_lab.delay(lab.id)
        return Response(status=204)


class RunCreateSerializer(serializers.Serializer):
    adapter = serializers.ChoiceField(choices=list(ADAPTERS))
    args = serializers.DictField(child=serializers.CharField(max_length=500, allow_blank=True), default=dict)
    proposed_by = serializers.ChoiceField(choices=["learner", "copilot"], default="learner")


class RunListView(APIView):
    def get(self, request, pk):
        lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
        return Response([run_payload(r) for r in lab.runs.all()[:100]])

    def post(self, request, pk):
        lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
        ser = RunCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        adapter, args = ser.validated_data["adapter"], ser.validated_data["args"]
        spec = ADAPTERS[adapter]
        args = {a["name"]: args.get(a["name"], a.get("default", "")) for a in spec["args"]}
        run = ToolRun(lab=lab, adapter=adapter, args=args, tier=spec["tier"],
                      proposed_by=ser.validated_data["proposed_by"])
        try:
            check(lab, adapter, args)
        except OutOfScope as exc:
            run.status, run.blocked_reason = ToolRun.Status.BLOCKED, str(exc)[:300]
            run.save()
            record(request.user, "lab.run_blocked", {"lab": lab.id, "adapter": adapter, "args": args,
                                                     "reason": run.blocked_reason, "proposed_by": run.proposed_by})
            return Response(run_payload(run), status=201)
        run.status = ToolRun.Status.QUEUED if spec["tier"] == "passive" else ToolRun.Status.NEEDS_APPROVAL
        run.save()
        record(request.user, "lab.run_requested", {"run": run.id, "adapter": adapter, "args": args, "tier": run.tier})
        if run.status == ToolRun.Status.QUEUED:
            transaction.on_commit(lambda: tasks.execute_run.delay(run.id))
        return Response(run_payload(run), status=201)


class ApproveSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000, allow_blank=True, default="")


class ApproveView(APIView):
    def post(self, request, pk):
        run = get_object_or_404(ToolRun.objects.select_related("lab"), pk=pk, lab__user=request.user)
        if run.status != ToolRun.Status.NEEDS_APPROVAL:
            return Response({"detail": "This step does not need approval."}, status=409)
        ser = ApproveSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        reason = ser.validated_data["reason"].strip()
        if run.tier == "intrusive" and len(reason) < 10:
            return Response({"reason": ["Intrusive steps need a written reason (at least 10 characters)."]}, status=400)
        try:
            check(run.lab, run.adapter, run.args)  # the lab may have expired meanwhile
        except OutOfScope as exc:
            run.status, run.blocked_reason = ToolRun.Status.BLOCKED, str(exc)[:300]
            run.save(update_fields=["status", "blocked_reason"])
            return Response(run_payload(run))
        run.status, run.approved_by, run.approval_reason = ToolRun.Status.QUEUED, request.user, reason
        run.save(update_fields=["status", "approved_by", "approval_reason"])
        record(request.user, "lab.run_approved", {"run": run.id, "tier": run.tier, "reason": reason})
        transaction.on_commit(lambda: tasks.execute_run.delay(run.id))
        return Response(run_payload(run))


class RunDetailView(APIView):
    def get(self, request, pk):
        run = get_object_or_404(ToolRun, pk=pk, lab__user=request.user)
        return Response(run_payload(run))


COPILOT = (
    "You are the lab co-pilot on ShellMentor, coaching a learner through an isolated training lab. "
    + providers.FENCE_RULE + " You never run anything yourself; the learner chooses and approves every step. "
    "Write Markdown with three short sections: **What this output shows** (plain-language reading of the "
    "results, pointing at specific lines), **Why it matters** (risk, with the OWASP/CWE category if relevant), "
    "**Suggested next step** (one tool from: {tools}, with the exact target and arguments, and why). "
    "Only suggest targets from this lab's scope: {scope}. Keep it under 250 words."
)


def explain_messages(run, user) -> list[dict]:
    lab = run.lab
    findings = "\n".join(f"- [{f.severity}] {f.title}: {f.detail}" for f in run.findings.all()[:30]) or "none parsed"
    return [
        {"role": "system", "content": COPILOT.format(tools=", ".join(TEMPLATES[lab.template]["adapters"]),
                                                     scope=", ".join(scope_list(lab)) or "none")
         + " " + LEVEL.get(user.level, LEVEL["beginner"])},
        {"role": "user", "content": (
            f"Learner level: {user.level}. Tool: {ADAPTERS[run.adapter]['name']}. Status: {run.status}.\n"
            f"Command: {run.command or '(not run)'}\nParsed findings:\n{findings}\n\nRaw output:\n"
            + providers.fence("tool_output", run.output[-8000:] or run.blocked_reason or "(empty)", 8000))},
    ]


class ExplainPromptView(APIView):
    """Learner's own AI: the co-pilot prompt for one run, run in their browser."""

    def get(self, request, pk):
        run = get_object_or_404(ToolRun.objects.select_related("lab"), pk=pk, lab__user=request.user)
        return Response({"messages": explain_messages(run, request.user)})


class ExplainView(APIView):
    def post(self, request, pk):
        run = get_object_or_404(ToolRun.objects.select_related("lab"), pk=pk, lab__user=request.user)
        try:
            model = providers.resolve("copilot")
        except providers.NoModelChosen as exc:
            return sse_response(lambda: iter([{"error": str(exc)}]))
        messages = explain_messages(run, request.user)

        def gen():
            for delta in providers.chat_stream(model, messages):
                yield {"delta": delta}
            yield {"done": True}

        return sse_response(gen)


class FindingListView(APIView):
    def get(self, request, pk):
        lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
        return Response([{"id": f.id, "severity": f.severity, "title": f.title, "detail": f.detail,
                          "adapter": f.run.adapter, "cwe": f.cwe, "created_at": f.created_at}
                         for f in Finding.objects.filter(lab=lab).select_related("run")])


# ---------------------------------------------------------------- hands-on missions
from django.db.models import Count, Q, Sum  # noqa: E402
from rest_framework.throttling import UserRateThrottle  # noqa: E402

from labs import missions as M  # noqa: E402
from labs.models import Mission, Objective, ObjectiveSolve  # noqa: E402


class CheckThrottle(UserRateThrottle):
    scope = "mission_check"  # its own counter, not the shared per-user one
    rate = "30/min"


class CoachThrottle(UserRateThrottle):
    scope = "lab_coach"  # its own counter, not the shared per-user one
    rate = "120/hour"


def _solved_keys(user, mission) -> set[str]:
    return set(ObjectiveSolve.objects.filter(user=user, objective__mission=mission, solved_at__isnull=False)
               .values_list("objective__key", flat=True))


def mission_card(m: Mission, user) -> dict:
    objs = list(m.objectives.all())
    solved = _solved_keys(user, m)
    return {"slug": m.slug, "module": m.module, "title": m.title, "level": m.level, "lab": m.lab,
            "minutes": m.minutes, "summary": m.summary, "objective_count": len(objs),
            "solved_count": len(solved), "points": sum(o.points for o in objs),
            "points_earned": sum(o.points for o in objs if o.key in solved)}


class MissionListView(APIView):
    def get(self, request):
        qs = Mission.objects.prefetch_related("objectives")
        if mod := request.query_params.get("module"):
            qs = qs.filter(module=mod)
        return Response([mission_card(m, request.user) for m in qs])


class MissionDetailView(APIView):
    def get(self, request, slug):
        m = get_object_or_404(Mission.objects.prefetch_related("objectives"), slug=slug)
        solved = _solved_keys(request.user, m)
        data = mission_card(m, request.user)
        data["brief_md"] = m.brief_md
        data["targets"] = TEMPLATES[m.lab]["targets"]
        data["objectives"] = [{"key": o.key, "prompt": o.prompt, "points": o.points, "hint": o.hint,
                               "solved": o.key in solved} for o in m.objectives.all()]
        return Response(data)


class MissionStartView(APIView):
    def post(self, request, slug):
        m = get_object_or_404(Mission, slug=slug)
        with transaction.atomic():
            current = LabInstance.objects.select_for_update().filter(
                user=request.user, status__in=["starting", "running"]).first()
            if current:
                if current.mission == m.slug:
                    return Response(lab_payload(current))
                return Response({"detail": "You already have a lab running. Stop it first.",
                                 "lab": lab_payload(current)}, status=409)
            lab = LabInstance.objects.create(user=request.user, template=m.lab, mission=m.slug,
                                             expires_at=timezone.now() + timedelta(minutes=LAB_MINUTES))
        record(request.user, "lab.start", {"lab": lab.id, "template": lab.template, "mission": m.slug})
        touch_activity(request.user)
        transaction.on_commit(lambda: tasks.start_lab.delay(lab.id))
        return Response(lab_payload(lab), status=201)


class CheckSerializer(serializers.Serializer):
    key = serializers.CharField(max_length=64)
    answer = serializers.CharField(max_length=500, allow_blank=True)


class MissionCheckView(APIView):
    throttle_classes = [CheckThrottle]

    def post(self, request, slug):
        m = get_object_or_404(Mission, slug=slug)
        ser = CheckSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        obj = get_object_or_404(Objective, mission=m, key=ser.validated_data["key"])
        solve, _ = ObjectiveSolve.objects.get_or_create(user=request.user, objective=obj)
        correct = M.is_correct(obj, ser.validated_data["answer"])
        solve.attempts += 1
        if correct and not solve.solved_at:
            solve.solved_at = timezone.now()
        solve.save()
        record(request.user, "mission.check", {"mission": m.slug, "objective": obj.key, "correct": correct})
        touch_activity(request.user)
        return Response({"correct": correct, "points": obj.points if correct else 0,
                         "mission": mission_card(m, request.user)})


class TerminalTicketView(APIView):
    """A 60-second ticket for the browser terminal of the learner's own lab."""

    def post(self, request, pk):
        lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
        if lab.status != LabInstance.Status.RUNNING or not lab.workbench:
            return Response({"detail": "The lab's workbench is not running yet."}, status=409)
        try:
            ticket = M.mint_ticket(lab.id, request.user.id)
        except RuntimeError:
            return Response({"detail": "Terminals are not configured on this server."}, status=503)
        record(request.user, "lab.terminal", {"lab": lab.id, "mission": lab.mission})
        return Response({"path": "/term/ws", "ticket": ticket, "expires_in": 60})


class CoachSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=2000, allow_blank=True, required=False, default="")
    mode = serializers.ChoiceField(choices=list(M.COACH_MODES), default="ask")
    terminal = serializers.CharField(max_length=60000, allow_blank=True, required=False, default="")
    # set when the coach steps in by itself because the learner looks stuck
    auto_reason = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")


def _coach(request, pk):
    lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
    ser = CoachSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    mission = Mission.objects.prefetch_related("objectives").filter(slug=lab.mission).first() if lab.mission else None
    solved = _solved_keys(request.user, mission) if mission else set()
    touch_activity(request.user)
    return M.coach_messages(request.user, lab, mission, ser.validated_data["question"], ser.validated_data["mode"],
                            ser.validated_data["terminal"], solved)


def _guide_coach(request, pk) -> str:
    lab = get_object_or_404(LabInstance, pk=pk, user=request.user)
    ser = CoachSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    d = ser.validated_data
    mission = Mission.objects.prefetch_related("objectives").filter(slug=lab.mission).first() if lab.mission else None
    objectives = list(mission.objectives.all()) if mission else []
    solved = _solved_keys(request.user, mission) if mission else set()
    current = next((o for o in objectives if o.key not in solved), None)
    level, solve = 0, None
    if current is not None and d["mode"] == "hint" and not d["auto_reason"]:
        solve, _ = ObjectiveSolve.objects.get_or_create(user=request.user, objective=current)
        level = solve.hints_used
    touch_activity(request.user)
    text = guide_coach.reply(request.user, mission, objectives, solved, d["mode"], d["question"], d["terminal"],
                             hint_level=level, auto_reason=d["auto_reason"], targets=lab.targets)
    if solve is not None and solve.hints_used < 2:
        solve.hints_used += 1
        solve.save(update_fields=["hints_used"])
    record(request.user, "lab.guide", {"lab": lab.id, "mission": lab.mission, "mode": d["mode"], "hint_level": level})
    return text


class CoachPromptView(APIView):
    """Learner's own AI: the coach prompt, run in their browser."""

    throttle_classes = [CoachThrottle]

    def post(self, request, pk):
        return Response({"messages": _coach(request, pk)})


class CoachView(APIView):
    """For users without their own AI: the server model if an instructor chose
    one, otherwise the built-in Guide. Streams over SSE either way."""

    throttle_classes = [CoachThrottle]

    def post(self, request, pk):
        u = request.user
        if not u.has_api_key and engine.server_model("copilot") is None:
            text = _guide_coach(request, pk)  # before streaming, so 404/400 are real status codes
            return sse_response(lambda: engine.stream(text))
        messages = _coach(request, pk)
        deltas = engine.llm_stream(u, "copilot", messages, max_tokens=M.COACH_MAX_TOKENS)

        def gen():
            for delta in deltas:
                yield {"delta": delta}
            yield {"done": True}

        return sse_response(gen)
