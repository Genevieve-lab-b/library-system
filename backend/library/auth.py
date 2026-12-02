import json
import urllib.error
import urllib.request

from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import Profile


def verify_token(token):
    """Ask Supabase who owns this access token. Returns the user id, or None."""
    request = urllib.request.Request(
        settings.SUPABASE_URL + "/auth/v1/user",
        headers={"Authorization": "Bearer " + token, "apikey": settings.SUPABASE_ANON_KEY},
    )
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            return json.load(response)["id"]
    except (urllib.error.HTTPError, urllib.error.URLError):
        return None


class SupabaseAuthentication(BaseAuthentication):
    """Reads 'Authorization: Bearer <token>' and sets request.user to the Profile."""

    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return None  # no token -> request.user is None -> views answer 401

        user_id = verify_token(header[len("Bearer "):])
        if user_id is None:
            raise AuthenticationFailed("Invalid or expired token. Please log in again.")

        try:
            profile = Profile.objects.get(id=user_id)
        except Profile.DoesNotExist as exc:
            raise AuthenticationFailed("Your library profile is missing. Contact a librarian.") from exc
        if not profile.is_active:
            raise AuthenticationFailed("Your library account has been deactivated. Contact a librarian.")
        return (profile, None)

    def authenticate_header(self, request):
        return "Bearer"  # makes DRF answer 401 (not 403) when not logged in
