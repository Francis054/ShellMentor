import time

from celery import shared_task
from django.utils import timezone

from audit.models import record

from . import parsers, runner_client
from .models import Finding, LabInstance, ToolRun

MAX_OUTPUT = 200_000


@shared_task
def start_lab(lab_id: int) -> None:
    lab = LabInstance.objects.get(pk=lab_id)
    try:
        info = runner_client.create_lab(lab.id, lab.template, lab.mission)
    except runner_client.RunnerError as exc:
        lab.status, lab.error = LabInstance.Status.FAILED, str(exc)[:300]
        lab.save(update_fields=["status", "error"])
        return
    lab.network, lab.subnet, lab.targets = info["network"], info["subnet"], info["targets"]
    lab.workbench = info.get("workbench", "")
    lab.status = LabInstance.Status.RUNNING
    lab.save(update_fields=["network", "subnet", "targets", "workbench", "status"])


@shared_task
def stop_lab(lab_id: int) -> None:
    lab = LabInstance.objects.get(pk=lab_id)
    try:
        runner_client.destroy_lab(lab.id)
    except runner_client.RunnerError:
        pass
    lab.status = LabInstance.Status.STOPPED
    lab.save(update_fields=["status"])


@shared_task
def expire_labs() -> int:
    n = 0
    for lab in LabInstance.objects.filter(status__in=["starting", "running"], expires_at__lt=timezone.now()):
        stop_lab(lab.id)
        record(lab.user, "lab.expired", {"lab": lab.id})
        n += 1
    return n


@shared_task(soft_time_limit=1100)
def execute_run(run_id: int) -> None:
    run = ToolRun.objects.select_related("lab").get(pk=run_id)
    if run.status != ToolRun.Status.QUEUED:
        return
    run.status = ToolRun.Status.RUNNING
    run.save(update_fields=["status"])
    buf, last_save = [], time.monotonic()
    try:
        for ev in runner_client.run(run.lab_id, run.adapter, run.args):
            if "out" in ev:
                if not run.command and ev["out"].startswith("$ "):
                    run.command = ev["out"][2:].strip()
                    continue
                buf.append(ev["out"])
                if time.monotonic() - last_save > 1.0:
                    run.output = "".join(buf)[-MAX_OUTPUT:]
                    run.save(update_fields=["output", "command"])
                    last_save = time.monotonic()
            elif "exit" in ev:
                run.exit_code = ev["exit"]
            elif "rejected" in ev:
                run.status, run.blocked_reason = ToolRun.Status.BLOCKED, ev["rejected"][:300]
                record(run.lab.user, "lab.run_blocked_by_runner", {"run": run.id, "reason": ev["rejected"]})
            elif "error" in ev:
                run.status = ToolRun.Status.FAILED
                buf.append(f"\n[error] {ev['error']}\n")
    except runner_client.RunnerError as exc:
        run.status = ToolRun.Status.FAILED
        buf.append(f"\n[error] {exc}\n")
    run.output = "".join(buf)[-MAX_OUTPUT:]
    if run.status == ToolRun.Status.RUNNING:
        run.status = ToolRun.Status.DONE
        for f in parsers.PARSERS[run.adapter](run.output)[:200]:
            Finding.objects.create(lab=run.lab, run=run, **f)
    run.finished_at = timezone.now()
    run.save()
