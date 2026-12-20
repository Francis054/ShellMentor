from django.contrib import admin

from .models import Digest, FeedItem, FeedSource


@admin.register(FeedSource)
class FeedSourceAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "enabled", "last_fetched_at", "last_error"]
    list_editable = ["enabled"]


@admin.register(FeedItem)
class FeedItemAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "cve_id", "published_at"]
    list_filter = ["kind", "source"]
    search_fields = ["title", "cve_id"]


admin.site.register(Digest)
