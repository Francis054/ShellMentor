from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from common.modules import MODULES
from guide import engine
from guide import tutor as guide_tutor
from learning.models import Lesson, touch_activity
from llm.sse import sse_response
from tutor.models import ChatSession, Message
from tutor.prompts import system_prompt

HISTORY = 12


class AskThrottle(UserRateThrottle):
    scope = "tutor_ask"  # its own counter, not the shared per-user one
    rate = "60/hour"


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "role", "content", "model", "created_at"]


class SessionSerializer(serializers.ModelSerializer):
    lesson = serializers.SlugRelatedField(slug_field="slug", queryset=Lesson.objects.all(), required=False,
                                          allow_null=True)
    module = serializers.ChoiceField(choices=list(MODULES))

    class Meta:
        model = ChatSession
        fields = ["id", "module", "title", "lesson", "created_at"]
        read_only_fields = ["id", "title", "created_at"]


class SessionListView(APIView):
    def get(self, request):
        qs = ChatSession.objects.filter(user=request.user).select_related("lesson")
        if m := request.query_params.get("module"):
            qs = qs.filter(module=m)
        return Response(SessionSerializer(qs[:50], many=True).data)

    def post(self, request):
        ser = SessionSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        s = ser.save(user=request.user, title=MODULES[ser.validated_data["module"]]["persona"])
        return Response(SessionSerializer(s).data, status=status.HTTP_201_CREATED)


class SessionDetailView(APIView):
    def _get(self, request, pk):
        return get_object_or_404(ChatSession, pk=pk, user=request.user)

    def get(self, request, pk):
        s = self._get(request, pk)
        data = SessionSerializer(s).data
        data["messages"] = MessageSerializer(s.messages.all(), many=True).data
        return Response(data)

    def delete(self, request, pk):
        self._get(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AskSerializer(serializers.Serializer):
    content = serializers.CharField(max_length=4000)
    mode = serializers.ChoiceField(choices=["hint", "explain"], default="hint")


class AskView(APIView):
    throttle_classes = [AskThrottle]

    def post(self, request, pk):
        session = get_object_or_404(ChatSession.objects.select_related("lesson"), pk=pk, user=request.user)
        ser = AskSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        u = request.user
        content, mode = ser.validated_data["content"], ser.validated_data["mode"]
        if not u.has_api_key and engine.server_model("tutor") is None:  # no AI anywhere: the built-in Guide
            _start_turn(request, session, content, mode)
            text = guide_tutor.reply(session.module, request.user.level, session.lesson, mode, content)
            Message.objects.create(session=session, role="assistant", content=text, model=engine.GUIDE)
            return sse_response(lambda: engine.stream(text))
        messages = _start_turn(request, session, content, mode)
        deltas = engine.llm_stream(u, "tutor", messages)
        model = engine.model_name(u, "tutor")

        def gen():
            parts = []
            for delta in deltas:
                parts.append(delta)
                yield {"delta": delta}
            msg = Message.objects.create(session=session, role="assistant", content="".join(parts), model=model)
            yield {"done": True, "message_id": msg.id}

        return sse_response(gen)




def _start_turn(request, session, content: str, mode: str) -> list[dict]:
    """Store the learner's message and build the prompt (system + recent history)."""
    Message.objects.create(session=session, role="user", content=content)
    if session.title == MODULES[session.module]["persona"]:
        session.title = content[:80]
        session.save(update_fields=["title"])
    touch_activity(request.user)
    history = list(session.messages.order_by("-created_at", "-id")[:HISTORY])[::-1]
    messages = [{"role": "system", "content": system_prompt(session.module, request.user.level, session.lesson, mode)}]
    return messages + [{"role": m.role, "content": m.content} for m in history]


class PrepareView(APIView):
    """Learner's own AI: store the question and return the prompt. The browser
    sends it to the learner's Ollama / LM Studio, then POSTs the answer to reply/."""

    throttle_classes = [AskThrottle]

    def post(self, request, pk):
        session = get_object_or_404(ChatSession.objects.select_related("lesson"), pk=pk, user=request.user)
        ser = AskSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response({"messages": _start_turn(request, session, ser.validated_data["content"],
                                                 ser.validated_data["mode"])})


class ReplySerializer(serializers.Serializer):
    content = serializers.CharField(max_length=20000)
    model = serializers.CharField(max_length=200, required=False, allow_blank=True)


class ReplyView(APIView):
    def post(self, request, pk):
        session = get_object_or_404(ChatSession, pk=pk, user=request.user)
        ser = ReplySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        model = (ser.validated_data.get("model") or request.user.ai_model or "")[:200]
        msg = Message.objects.create(session=session, role="assistant", content=ser.validated_data["content"], model=model)
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)
