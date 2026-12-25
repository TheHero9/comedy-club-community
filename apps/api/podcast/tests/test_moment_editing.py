"""Editing your own moment: the same rules as adding one, and nobody else's."""

import pytest

from podcast.models import Moment

pytestmark = pytest.mark.django_db


@pytest.fixture
def moment(episode, alice):
    return Moment.objects.create(episode=episode, user=alice, timestamp_sec=60, label="старо")


def _patch(client, moment, headers, **data):
    return client.patch(
        f"/api/moments/{moment.id}", data=data, content_type="application/json", **headers
    )


def test_the_owner_can_change_the_time_and_the_words(client, moment, as_alice):
    response = _patch(client, moment, as_alice, timestamp="1:00:29", label="  ново  ")
    assert response.status_code == 200, response.content
    assert response.json()["is_mine"] is True
    moment.refresh_from_db()
    assert (moment.timestamp_sec, moment.label) == (3629, "ново")


def test_an_emptied_time_turns_it_into_a_note(client, moment, as_alice):
    assert _patch(client, moment, as_alice, timestamp="", label="бележка").status_code == 200
    moment.refresh_from_db()
    assert moment.timestamp_sec is None


@pytest.mark.parametrize(
    "data",
    [
        {"timestamp": "4:75", "label": "x"},
        {"timestamp": "9:00:00", "label": "past the end"},
        {"timestamp": "1:00", "label": "   "},
    ],
)
def test_a_bad_edit_changes_nothing(client, moment, as_alice, data):
    assert _patch(client, moment, as_alice, **data).status_code == 422
    moment.refresh_from_db()
    assert (moment.timestamp_sec, moment.label) == (60, "старо")


def test_nobody_else_can_edit_it_not_even_a_moderator(
    client, moment, bob, as_bob, moderator, as_moderator
):
    """🔒 A moderator may remove a moment, never rewrite it under its author's name."""
    for headers in (as_bob, as_moderator):
        assert _patch(client, moment, headers, label="подменено").status_code == 403
    assert _patch(client, moment, {}, label="подменено").status_code == 401
    moment.refresh_from_db()
    assert moment.label == "старо"
