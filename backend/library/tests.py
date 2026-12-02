import uuid
from datetime import date, timedelta
from unittest.mock import patch

from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Book, Loan, Profile
from .views import calculate_fine


# In tests we don't call Supabase: the "token" is simply the user's id.
@patch("library.auth.verify_token", side_effect=lambda token: token)
class LibraryTests(APITestCase):

    def setUp(self):
        self.member = Profile.objects.create(id=uuid.uuid4(), role="member")
        self.librarian = Profile.objects.create(id=uuid.uuid4(), role="librarian")
        self.book = Book.objects.create(title="The Hobbit", isbn="111", copies=10)

    def login(self, profile):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + str(profile.id))

    def test_1_member_can_borrow(self, mock):
        self.login(self.member)
        response = self.client.post("/api/loans/", {"book_id": self.book.id}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Loan.objects.count(), 1)

    def test_book_detail_uses_uuid_id(self, mock):
        self.login(self.member)
        response = self.client.get(f"/api/books/{self.book.id}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], self.book.id)

    def test_profile_returns_authenticated_role(self, mock):
        self.librarian.email = "librarian@example.com"
        self.librarian.full_name = "Library Librarian"
        self.librarian.phone_number = "+27123456789"
        self.librarian.save()
        self.login(self.librarian)
        response = self.client.get("/api/profile/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["role"], "librarian")
        self.assertEqual(response.data["email"], "librarian@example.com")
        self.assertEqual(response.data["full_name"], "Library Librarian")
        self.assertEqual(response.data["phone_number"], "+27123456789")

    def test_member_cannot_list_or_deactivate_members(self, mock):
        self.login(self.member)
        self.assertEqual(self.client.get("/api/members/").status_code, 403)
        response = self.client.patch(
            f"/api/members/{self.member.id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        self.member.refresh_from_db()
        self.assertTrue(self.member.is_active)

    def test_librarian_can_deactivate_member_without_deleting_history(self, mock):
        loan = Loan.objects.create(book=self.book, member=self.member, due_date=timezone.localdate())
        self.login(self.librarian)
        response = self.client.patch(
            f"/api/members/{self.member.id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["is_active"])
        self.assertTrue(Loan.objects.filter(id=loan.id).exists())

    def test_librarian_can_view_member_directory_and_summary(self, mock):
        self.member.full_name = "Member One"
        self.member.email = "member@example.com"
        self.member.save()
        self.login(self.librarian)

        members_response = self.client.get("/api/members/?search=Member")
        self.assertEqual(members_response.status_code, 200)
        self.assertEqual(members_response.data["count"], 1)
        self.assertEqual(members_response.data["results"][0]["email"], "member@example.com")

        summary_response = self.client.get("/api/librarian/summary/")
        self.assertEqual(summary_response.status_code, 200)
        self.assertEqual(summary_response.data["members"], 1)
        self.assertEqual(summary_response.data["active_members"], 1)
        self.assertEqual(summary_response.data["books"], 1)

    def test_inactive_member_cannot_access_api(self, mock):
        self.member.is_active = False
        self.member.save(update_fields=["is_active"])
        self.login(self.member)
        response = self.client.get("/api/profile/")
        self.assertEqual(response.status_code, 401)

    def test_member_can_update_own_profile(self, mock):
        self.login(self.member)
        response = self.client.patch(
            "/api/profile/",
            {"full_name": "Updated Member", "phone_number": "+27111222333"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["full_name"], "Updated Member")
        self.assertEqual(response.data["phone_number"], "+27111222333")

    def test_profile_rejects_incomplete_or_local_phone_number(self, mock):
        self.login(self.member)
        for phone_number in ("", "0712345678", "+27", "+0123456789", "+27123"):
            with self.subTest(phone_number=phone_number):
                response = self.client.patch(
                    "/api/profile/",
                    {"full_name": "Updated Member", "phone_number": phone_number},
                    format="json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn("international format", response.data["error"])

    def test_2_fourth_loan_is_rejected(self, mock):
        for _ in range(3):
            Loan.objects.create(book=self.book, member=self.member, due_date=timezone.localdate())
        self.login(self.member)
        response = self.client.post("/api/loans/", {"book_id": self.book.id}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("already have 3 books", response.data["error"])

    def test_3_bad_input(self, mock):
        self.login(self.member)
        response = self.client.post("/api/loans/", {"book_id": "abc"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_4_member_cannot_create_book(self, mock):
        self.login(self.member)
        response = self.client.post("/api/books/", {"title": "X", "isbn": "222"}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_5_fine_calculation(self, mock):
        # Directly: 3 days late x R5 = R15, and on time = R0
        self.assertEqual(calculate_fine(date(2026, 11, 1), date(2026, 11, 4)), 15)
        self.assertEqual(calculate_fine(date(2026, 11, 4), date(2026, 11, 1)), 0)

        # Through the API: return a loan that was due 3 days ago
        loan = Loan.objects.create(book=self.book, member=self.member,
                                   due_date=timezone.localdate() - timedelta(days=3))
        self.login(self.member)
        response = self.client.patch(f"/api/loans/{loan.id}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["fine"], 15)
