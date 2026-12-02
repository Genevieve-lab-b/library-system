import uuid

from django.conf import settings
from django.db import models
# The tables are created by schema.sql in Supabase, so Django must not create
# them (managed=False). Only during tests does Django create them in SQLite.
# Do NOT run makemigrations / migrate for this app.


class Profile(models.Model):
    id = models.UUIDField(primary_key=True)  # same id as Supabase auth.users
    role = models.TextField(default="member")  # 'librarian' or 'member'
    email = models.EmailField(default="", blank=True)
    full_name = models.TextField(default="", blank=True)
    phone_number = models.TextField(default="", blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "profiles"
        managed = settings.TESTING


class Book(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.TextField()
    isbn = models.TextField(unique=True)
    copies = models.IntegerField(default=1)

    class Meta:
        db_table = "books"
        managed = settings.TESTING


class Loan(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    book = models.ForeignKey(Book, on_delete=models.CASCADE)        # column book_id
    member = models.ForeignKey(Profile, on_delete=models.CASCADE)   # column member_id
    due_date = models.DateField()
    returned = models.BooleanField(default=False)
    returned_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "loans"
        managed = settings.TESTING
