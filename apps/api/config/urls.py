from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path

from .api import api

urlpatterns = [
    # Configurable, so production can move it off the guessable `/admin/`.
    path(settings.DJANGO_ADMIN_PATH, admin.site.urls),
    path("api/", api.urls),
]

# Local dev only. In production, verification screenshots are served from private
# object storage via short-lived signed URLs, never by Django.
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
