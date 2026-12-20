from django.db.models import Q
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsInstructor
from intel.models import Digest, FeedItem
from intel.tasks import refresh_and_digest


class ItemListView(APIView):
    def get(self, request):
        qs = FeedItem.objects.select_related("source")
        p = request.query_params
        if q := p.get("q", "").strip()[:100]:
            qs = qs.filter(Q(title__icontains=q) | Q(summary__icontains=q) | Q(cve_id__iexact=q) | Q(vendor__icontains=q))
        if k := p.get("kind"):
            qs = qs.filter(kind=k)
        if m := p.get("module"):
            qs = qs.filter(tags__contains=[f"module:{m}"])
        return Response([{
            "id": i.id, "source": i.source.name, "kind": i.kind, "title": i.title, "url": i.url,
            "summary": i.summary, "published_at": i.published_at, "cve_id": i.cve_id, "severity": i.severity,
            "tags": [t for t in i.tags if not t.startswith("module:")],
        } for i in qs[:100]])


class DigestLatestView(APIView):
    def get(self, request):
        d = Digest.objects.first()
        if not d:
            return Response({"detail": "No digest yet."}, status=404)
        return Response({"date": d.date, "body_md": d.body_md, "radar": d.radar, "model": d.model})


class RefreshView(APIView):
    permission_classes = [IsInstructor]

    def post(self, request):
        refresh_and_digest.delay()
        return Response({"queued": True})
