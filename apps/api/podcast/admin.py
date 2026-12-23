"""Django Admin = the entire moderation backend.

Every list view here is tuned to avoid N+1 queries (list_select_related) and to keep
FK widgets usable at ~1,000 episodes (raw_id_fields / autocomplete_fields).
"""

from django import forms
from django.contrib import admin, messages
from django.contrib.admin.helpers import ACTION_CHECKBOX_NAME
from django.db.models import Count
from django.shortcuts import render
from django.utils import timezone
from django.utils.html import format_html

from .models import (
    Channel,
    ChannelMembership,
    Chapter,
    Comment,
    Episode,
    EpisodeParticipant,
    EpisodeTopic,
    EpisodeTopicVote,
    Favorite,
    ModerationDecision,
    Moment,
    ParticipantProposal,
    Person,
    PersonalTag,
    Rating,
    Report,
    Topic,
    Transcript,
    TranscriptSegment,
    UserProfile,
    WatchEvent,
)

admin.site.site_header = "Comedy Club Community"
admin.site.site_title = "Comedy Club Admin"
admin.site.index_title = "Moderation & content"


# ---------------------------------------------------------------------------
# Channels & episodes
# ---------------------------------------------------------------------------


@admin.register(Channel)
class ChannelAdmin(admin.ModelAdmin):
    # `display_order` is editable straight from the list so the curated order can
    # be nudged without a deploy. `manage.py set_channel_order` rewrites it.
    list_display = (
        "display_order",
        "name",
        "handle",
        "episode_count",
        "is_active",
        "last_synced_at",
    )
    list_editable = ("display_order",)
    list_display_links = ("name",)
    list_filter = ("is_active",)
    search_fields = ("name", "handle", "youtube_channel_id")
    readonly_fields = ("slug", "created_at", "last_synced_at")
    ordering = ("display_order", "name")

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_episodes=Count("episodes"))

    @admin.display(description="Episodes", ordering="_episodes")
    def episode_count(self, obj):
        return obj._episodes


class ChapterInline(admin.TabularInline):
    model = Chapter
    extra = 0


class EpisodeParticipantInline(admin.TabularInline):
    model = EpisodeParticipant
    extra = 1
    autocomplete_fields = ("person",)


@admin.register(Episode)
class EpisodeAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "channel",
        "upload_date",
        "kind_badge",
        "access_badge",
        "duration_display",
        "public_score",
        "rating_count",
    )
    list_filter = ("channel", "content_kind", "availability", "members_only", "upload_date")
    search_fields = ("title", "description", "youtube_id")
    list_select_related = ("channel",)
    date_hierarchy = "upload_date"
    ordering = ("-upload_date",)
    inlines = [ChapterInline, EpisodeParticipantInline]
    readonly_fields = (
        "youtube_id",
        "slug",
        "thumbnail_preview",
        "public_score",
        "elite_score",
        "rating_count",
        "elite_rating_count",
        "created_at",
        "updated_at",
    )
    fieldsets = (
        ("YouTube", {
            "fields": (
                "channel", "youtube_id", "url", "title", "slug", "description",
                "upload_date", "duration_sec", "thumbnail_url", "thumbnail_preview",
            )
        }),
        ("Classification", {
            "fields": ("content_kind", "availability", "members_only", "language")
        }),
        ("YouTube stats", {
            "fields": ("view_count", "like_count", "yt_comment_count"),
            "description": "view_count is NULL on members-only episodes - YouTube does not report it.",
        }),
        ("Derived scores (cache over Rating - do not edit)", {
            "fields": ("public_score", "elite_score", "rating_count", "elite_rating_count"),
            "classes": ("collapse",),
        }),
        ("Timestamps", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    @admin.display(description="Kind", ordering="content_kind")
    def kind_badge(self, obj):
        return obj.get_content_kind_display()

    @admin.display(description="Access", ordering="availability")
    def access_badge(self, obj):
        return obj.get_availability_display()

    @admin.display(description="Duration", ordering="duration_sec")
    def duration_display(self, obj):
        if not obj.duration_sec:
            return "-"
        hours, remainder = divmod(obj.duration_sec, 3600)
        minutes, seconds = divmod(remainder, 60)
        if hours:
            return f"{hours}:{minutes:02d}:{seconds:02d}"
        return f"{minutes}:{seconds:02d}"

    @admin.display(description="Thumbnail")
    def thumbnail_preview(self, obj):
        if not obj.thumbnail_url:
            return "-"
        return format_html(
            '<img src="{}" style="max-height:180px;border-radius:6px" />', obj.thumbnail_url
        )


@admin.register(Chapter)
class ChapterAdmin(admin.ModelAdmin):
    list_display = ("episode", "start_sec", "title")
    search_fields = ("title", "episode__title")
    list_select_related = ("episode",)
    raw_id_fields = ("episode",)


@admin.register(Transcript)
class TranscriptAdmin(admin.ModelAdmin):
    """Read-only. Transcripts are fetched, never authored here.

    ⚠️ No segment inline. One episode is ~150 segments, so an inline would render
    150 textareas per page load.
    """

    list_display = (
        "episode", "status", "source", "track_id",
        "segment_count", "word_count", "coverage", "checked_at",
    )
    list_filter = ("status", "source", "language", "episode__channel")
    search_fields = ("episode__title", "episode__youtube_id")
    list_select_related = ("episode",)
    raw_id_fields = ("episode",)
    readonly_fields = (
        "episode", "status", "source", "language", "track_id",
        "segment_count", "word_count", "covered_sec", "checked_at",
        "created_at", "updated_at",
    )
    ordering = ("-updated_at",)

    @admin.display(description="coverage")
    def coverage(self, obj):
        ratio = obj.coverage_ratio
        if ratio is None:
            return "-"
        # ⚠️ Well under 100% means the caption track stopped early: a partial
        # transcript that otherwise looks complete.
        return format_html(
            '<span style="color:{}">{:.0%}</span>',
            "#b00" if ratio < 0.9 else "inherit",
            ratio,
        )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(TranscriptSegment)
class TranscriptSegmentAdmin(admin.ModelAdmin):
    """Spot-checking one passage. Not a browsing surface - there are ~115k rows."""

    list_display = ("transcript", "start_sec", "end_sec", "preview")
    search_fields = ("text",)
    list_select_related = ("transcript__episode",)
    raw_id_fields = ("transcript",)
    readonly_fields = ("transcript", "start_sec", "end_sec", "text")

    @admin.display(description="text")
    def preview(self, obj):
        return obj.text[:120]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


# ---------------------------------------------------------------------------
# People
# ---------------------------------------------------------------------------


# ---------------------------------------------------------------------------
# Bulk actions that carry a note
# ---------------------------------------------------------------------------


class NoteActionForm(forms.Form):
    """One note applied to every selected row."""

    note = forms.CharField(
        max_length=280,
        required=False,
        widget=forms.TextInput(attrs={"size": 70, "autofocus": "autofocus"}),
    )


def _note_action(model_admin, request, queryset, *, title, action_name, apply, note_label):
    """Django's action-with-intermediate-form, so a bulk action can WRITE A NOTE.

    🚨 This exists because `queryset.update(...)` cannot. The previous bulk
    resolve/dismiss actions set status, resolved_by and resolved_at and never
    touched `resolution_note` - so bulk-resolving left the note empty and the
    member saw a "Fixed" chip with no message. The note IS the feedback loop;
    an action that silently drops it defeats the feature it appears to serve.
    """
    form = NoteActionForm(request.POST if "apply_note" in request.POST else None)
    if "apply_note" in request.POST and form.is_valid():
        count = apply(request, queryset, form.cleaned_data["note"])
        model_admin.message_user(request, f"Updated {count} row(s).", messages.SUCCESS)
        return None

    form.fields["note"].label = note_label
    return render(
        request,
        "admin/note_action.html",
        {
            "title": title,
            "objects": queryset,
            "form": form,
            "action_name": action_name,
            "action_checkbox_name": ACTION_CHECKBOX_NAME,
            "opts": model_admin.model._meta,
        },
    )


def _apply_rejection(request, queryset, note):
    from podcast.services import participants as participant_service

    rejected = 0
    for proposal in queryset:
        try:
            participant_service.reject(
                proposal=proposal, moderator=request.user, note=note
            )
            rejected += 1
        except participant_service.ProposalError:
            continue
    return rejected


def _apply_report_status(status):
    def apply(request, queryset, note):
        updated = 0
        for report in queryset.exclude(status=status):
            report.status = status
            report.resolution_note = note[:280]
            report.resolved_by = request.user
            report.resolved_at = timezone.now()
            report.save(
                update_fields=["status", "resolution_note", "resolved_by", "resolved_at"]
            )
            updated += 1
        return updated

    return apply


@admin.register(Person)
class PersonAdmin(admin.ModelAdmin):
    list_display = ("name", "appearance_count", "user")
    search_fields = ("name", "bio")
    raw_id_fields = ("user",)
    readonly_fields = ("slug",)

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_appearances=Count("appearances"))

    @admin.display(description="Appearances", ordering="_appearances")
    def appearance_count(self, obj):
        return obj._appearances


@admin.register(EpisodeParticipant)
class EpisodeParticipantAdmin(admin.ModelAdmin):
    list_display = ("episode", "person", "role")
    list_filter = ("role",)
    search_fields = ("episode__title", "person__name")
    list_select_related = ("episode", "person")
    raw_id_fields = ("episode", "person", "added_by")


@admin.register(ParticipantProposal)
class ParticipantProposalAdmin(admin.ModelAdmin):
    """The review queue for community-suggested participants.

    🚨 THE WORKFLOW, and why Approve does not ask for a name: a proposal that
    carries only typed text has no persona yet. Create the `Person` by hand
    first (Podcast > People), then open the proposal, set `person` to it, save,
    and Approve. That is the "this person IS in the episode, but not under the
    correct name" step - approving MAPS the text onto a real persona rather
    than turning it into one.

    Approving a proposal with no `person` set is refused rather than guessed:
    inventing a persona from user text is exactly what would split Тонката /
    Тони / Донката into three people.
    """

    list_display = (
        "created_at",
        "status",
        "what_was_proposed",
        "person",
        "role",
        "episode",
        "proposed_by",
        "verified_by",
    )
    list_filter = ("status", "role", "created_at", "episode__channel")
    search_fields = ("proposed_name", "person__name", "episode__title", "note")
    list_select_related = ("episode", "person", "proposed_by", "verified_by")
    raw_id_fields = ("episode", "proposed_by", "verified_by")
    autocomplete_fields = ("person",)
    readonly_fields = ("created_at", "verified_at", "proposed_name", "proposed_by")
    ordering = ("-created_at",)
    date_hierarchy = "created_at"
    actions = ("approve_selected", "reject_selected")

    @admin.display(description="Proposed as")
    def what_was_proposed(self, obj):
        """The RAW text the member typed, which display_name hides once a
        person is attached - and that spelling is the whole reason a human is
        looking at this row."""
        if obj.proposed_name:
            return format_html("<em>{}</em>", obj.proposed_name)
        return obj.person.name if obj.person_id else "-"

    @admin.action(description="Approve selected (uses each row's Person)")
    def approve_selected(self, request, queryset):
        from podcast.services import participants as participant_service

        approved = 0
        skipped = []
        for proposal in queryset.select_related("episode", "person"):
            try:
                participant_service.approve(
                    proposal=proposal, moderator=request.user
                )
                approved += 1
            except participant_service.ProposalError as exc:
                skipped.append(f"#{proposal.id}: {exc}")

        if approved:
            self.message_user(
                request, f"Approved {approved} proposal(s).", messages.SUCCESS
            )
        if skipped:
            # Never silent. A skipped row means a typed name with no persona
            # chosen yet, and the moderator has to know which ones to go back to.
            self.message_user(
                request,
                "Skipped "
                + str(len(skipped))
                + ": "
                + "; ".join(skipped[:5])
                + ("..." if len(skipped) > 5 else ""),
                messages.WARNING,
            )

    @admin.action(description="Reject selected (with a note)")
    def reject_selected(self, request, queryset):
        return _note_action(
            self,
            request,
            queryset,
            title="Reject participant proposals",
            action_name="reject_selected",
            apply=_apply_rejection,
            note_label="Why (shown to the member who proposed it)",
        )


# ---------------------------------------------------------------------------
# Users & membership
# ---------------------------------------------------------------------------


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    # `handle` is the user's YouTube handle and is assigned HERE - it is the one
    # field on this model no identity provider can supply.
    list_display = ("__str__", "user", "handle", "role", "clerk_user_id")
    list_filter = ("role",)
    search_fields = (
        "display_name",
        "handle",
        "user__username",
        "user__email",
        "clerk_user_id",
    )
    list_select_related = ("user",)
    raw_id_fields = ("user",)
    readonly_fields = ("created_at",)


@admin.register(ChannelMembership)
class ChannelMembershipAdmin(admin.ModelAdmin):
    """🔒 The verification queue. Screenshots are private proof of a paid membership."""

    list_display = ("user", "channel", "is_verified", "tier", "member_since", "verified_at")
    list_filter = ("is_verified", "channel")
    search_fields = ("user__username", "user__email", "channel__name")
    list_select_related = ("user", "channel")
    raw_id_fields = ("user", "channel", "verified_by")
    readonly_fields = ("verified_at", "verified_by", "created_at", "screenshot_preview")
    actions = ("approve_verification", "revoke_verification")

    @admin.display(description="Screenshot")
    def screenshot_preview(self, obj):
        if not obj.verification_screenshot:
            return "No screenshot uploaded"
        return format_html(
            '<a href="{}" target="_blank"><img src="{}" style="max-height:400px" /></a>',
            obj.verification_screenshot.url,
            obj.verification_screenshot.url,
        )

    @admin.action(description="Approve selected memberships")
    def approve_verification(self, request, queryset):
        pending = list(queryset.filter(is_verified=False).values_list("user_id", "channel_id"))
        updated = queryset.filter(is_verified=False).update(
            is_verified=True, verified_at=timezone.now(), verified_by=request.user
        )
        episodes = self._resync_scores(pending)
        self.message_user(
            request,
            f"Verified {updated} membership(s) and recomputed {episodes} episode "
            f"score(s). Their existing ratings now count toward the elite score - "
            f"no backfill needed.",
            messages.SUCCESS,
        )

    @admin.action(description="Revoke verification")
    def revoke_verification(self, request, queryset):
        verified = list(queryset.filter(is_verified=True).values_list("user_id", "channel_id"))
        updated = queryset.filter(is_verified=True).update(
            is_verified=False, verified_at=None, verified_by=None
        )
        episodes = self._resync_scores(verified)
        self.message_user(
            request,
            f"Revoked {updated} membership(s), recomputed {episodes} episode score(s).",
            messages.WARNING,
        )

    @staticmethod
    def _resync_scores(pairs) -> int:
        """Elite scores are derived from verified membership, so a verification
        change must refresh every episode that user rated on that channel."""
        from podcast.services import scoring

        return sum(
            scoring.recompute_for_membership_change(user_id, channel_id)
            for user_id, channel_id in pairs
        )


# ---------------------------------------------------------------------------
# Personal engagement
# ---------------------------------------------------------------------------


@admin.register(Rating)
class RatingAdmin(admin.ModelAdmin):
    list_display = ("user", "episode", "score", "updated_at")
    list_filter = ("score", "episode__channel")
    search_fields = ("user__username", "episode__title")
    list_select_related = ("user", "episode")
    raw_id_fields = ("user", "episode")


@admin.register(WatchEvent)
class WatchEventAdmin(admin.ModelAdmin):
    list_display = ("user", "episode", "watched_on")
    list_filter = ("watched_on", "episode__channel")
    search_fields = ("user__username", "episode__title")
    list_select_related = ("user", "episode")
    raw_id_fields = ("user", "episode")


@admin.register(Favorite)
class FavoriteAdmin(admin.ModelAdmin):
    list_display = ("user", "episode", "created_at")
    search_fields = ("user__username", "episode__title")
    list_select_related = ("user", "episode")
    raw_id_fields = ("user", "episode")


@admin.register(PersonalTag)
class PersonalTagAdmin(admin.ModelAdmin):
    """🔒 Private to each user. Visible here for moderation only, never via the API."""

    list_display = ("user", "episode", "text")
    search_fields = ("text", "user__username")
    list_select_related = ("user", "episode")
    raw_id_fields = ("user", "episode")


# ---------------------------------------------------------------------------
# Community content
# ---------------------------------------------------------------------------


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("user", "episode", "excerpt", "is_spoiler", "is_hidden", "created_at")
    list_filter = ("is_hidden", "is_spoiler", "created_at", "episode__channel")
    search_fields = ("body", "user__username", "episode__title")
    list_select_related = ("user", "episode")
    raw_id_fields = ("user", "episode")
    actions = ("hide_comments", "unhide_comments")

    @admin.display(description="Comment")
    def excerpt(self, obj):
        return obj.body[:80] + ("..." if len(obj.body) > 80 else "")

    @admin.action(description="Hide selected comments")
    def hide_comments(self, request, queryset):
        self.message_user(request, f"Hid {queryset.update(is_hidden=True)} comment(s).")

    @admin.action(description="Unhide selected comments")
    def unhide_comments(self, request, queryset):
        self.message_user(request, f"Restored {queryset.update(is_hidden=False)} comment(s).")


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "usage_count")
    search_fields = ("name", "slug")
    readonly_fields = ("slug",)

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_uses=Count("episodes"))

    @admin.display(description="Episodes", ordering="_uses")
    def usage_count(self, obj):
        return obj._uses


@admin.register(EpisodeTopic)
class EpisodeTopicAdmin(admin.ModelAdmin):
    list_display = ("episode", "topic", "score", "added_by", "created_at")
    list_filter = ("topic", "episode__channel")
    search_fields = ("episode__title", "topic__name")
    list_select_related = ("episode", "topic", "added_by")
    raw_id_fields = ("episode", "topic", "added_by")


@admin.register(EpisodeTopicVote)
class EpisodeTopicVoteAdmin(admin.ModelAdmin):
    list_display = ("episode_topic", "user", "value")
    list_filter = ("value",)
    list_select_related = ("episode_topic", "user")
    raw_id_fields = ("episode_topic", "user")


@admin.register(Moment)
class MomentAdmin(admin.ModelAdmin):
    """Also the activity feed: "who is adding what, right now".

    🚨 `ordering` is set here deliberately. `Moment.Meta.ordering` is
    `["timestamp_sec"]` - position INSIDE an episode, which is right for the
    episode page and useless for moderation, where the question is what arrived
    most recently. A ModelAdmin's `ordering` overrides Meta for the admin only,
    so both readings stay correct. Without `created_at` in list_display there
    was no way to answer the question at all.
    """

    list_display = ("created_at", "user", "episode", "timestamp_display", "label", "score")
    list_filter = ("episode__channel", "created_at", "user")
    search_fields = ("label", "episode__title")
    list_select_related = ("episode", "user")
    raw_id_fields = ("episode", "user")
    ordering = ("-created_at",)
    date_hierarchy = "created_at"

    @admin.display(description="At", ordering="timestamp_sec")
    def timestamp_display(self, obj):
        # A moment with no timestamp is a note about the episode, not a point
        # inside it. `divmod(None, 60)` is a TypeError, which in a list_display
        # takes down the whole changelist page rather than one cell.
        if obj.timestamp_sec is None:
            return "-"
        minutes, seconds = divmod(obj.timestamp_sec, 60)
        return f"{minutes}:{seconds:02d}"


# ---------------------------------------------------------------------------
# Moderation
# ---------------------------------------------------------------------------


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = (
        "id", "status", "category", "reason", "target_display", "reporter",
        "reporter_email", "created_at",
    )
    list_filter = ("status", "category", "content_type", "created_at")
    search_fields = ("reason", "resolution_note", "reporter__username", "reporter_email")
    list_select_related = ("reporter", "content_type", "resolved_by")
    raw_id_fields = ("reporter", "resolved_by")
    readonly_fields = ("content_type", "object_id", "target_display", "created_at")
    actions = ("mark_resolved", "mark_dismissed")

    @admin.display(description="Target")
    def target_display(self, obj):
        # 🚨 content_type is nullable now - a general "the site is broken"
        # report points at nothing. This used to dereference
        # `obj.content_type.model` unconditionally and would have raised on the
        # first such report, taking the whole changelist down with it.
        if not obj.content_type_id:
            return "(no target - about the site)"
        target = obj.target
        return f"{obj.content_type.model}: {target}" if target else "(deleted)"

    @admin.action(description="Mark as resolved (with a note)")
    def mark_resolved(self, request, queryset):
        return _note_action(
            self,
            request,
            queryset,
            title="Resolve reports",
            action_name="mark_resolved",
            apply=_apply_report_status(Report.Status.RESOLVED),
            note_label="What you did (shown to the person who reported it)",
        )

    @admin.action(description="Dismiss (with a note)")
    def mark_dismissed(self, request, queryset):
        return _note_action(
            self,
            request,
            queryset,
            title="Dismiss reports",
            action_name="mark_dismissed",
            apply=_apply_report_status(Report.Status.DISMISSED),
            note_label="Why (shown to the person who reported it)",
        )


@admin.register(ModerationDecision)
class ModerationDecisionAdmin(admin.ModelAdmin):
    """Statements of reasons (DSA Art. 17) - the log a regulator can ask for.

    🚨 A suspended account cannot sign in to read its statement on /me, so the
    admin emails it from here: `user_email` is the address to write to. Content
    decisions are also shown to the member on /me.
    """

    list_display = ("created_at", "action", "ground", "user", "user_email", "decided_by")
    list_filter = ("action", "ground", "created_at")
    search_fields = ("statement", "content_excerpt", "user__username", "user__email")
    list_select_related = ("user", "decided_by")
    raw_id_fields = ("user", "decided_by", "report")
    readonly_fields = ("created_at",)
    ordering = ("-created_at",)

    @admin.display(description="Email", ordering="user__email")
    def user_email(self, obj):
        return obj.user.email if obj.user_id else ""
