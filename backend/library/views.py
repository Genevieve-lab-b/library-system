import re
import uuid
from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotAuthenticated, PermissionDenied
from rest_framework.response import Response

from .models import Book, Loan, Profile

PAGE_SIZE = 5
MAX_ACTIVE_LOANS = 3
LOAN_DAYS = 14


# ---------- helpers ----------

def require_role(request, *roles):
    """401 if not logged in. 403 if logged in with the wrong role."""
    if request.user is None:
        raise NotAuthenticated("Please log in first.")
    if roles and request.user.role not in roles:
        raise PermissionDenied("Only a " + " or ".join(roles) + " can do this.")


def error(message, status=400):
    return Response({"error": message}, status=status)


def get_data(request):
    return request.data if isinstance(request.data, dict) else {}


def calculate_fine(due_date, returned_on):
    """Fine = days late x rate. Returning on time (or early) costs 0."""
    days_late = (returned_on - due_date).days
    return max(days_late, 0) * settings.FINE_PER_DAY


def book_json(book):
    on_loan = book.loan_set.filter(returned=False).count()
    return {
        "id": book.id,
        "title": book.title,
        "isbn": book.isbn,
        "copies": book.copies,
        "available": book.copies - on_loan,
    }


def loan_json(loan):
    if loan.returned_at:
        end = timezone.localtime(loan.returned_at).date()
    else:
        end = timezone.localdate()  # still out: fine so far
    result = {
        "id": loan.id,
        "book_id": loan.book_id,
        "book_title": loan.book.title,
        "member_id": str(loan.member_id),
        "due_date": str(loan.due_date),
        "returned": loan.returned,
        "returned_at": loan.returned_at.isoformat() if loan.returned_at else None,
        "fine": calculate_fine(loan.due_date, end),
    }
    if loan.member_id:
        result.update({
            "member_name": loan.member.full_name,
            "member_email": loan.member.email,
            "member_phone": loan.member.phone_number,
        })
    return result


# ---------- books ----------

@api_view(["GET", "POST"])
def books(request):
    require_role(request)  # any logged-in user

    if request.method == "GET":
        books = Book.objects.order_by("title")
        search = request.query_params.get("search", "").strip()
        if search:
            books = books.filter(title__icontains=search)

        try:
            page = max(int(request.query_params.get("page", 1)), 1)
        except ValueError:
            return error("page must be a number.")

        count = books.count()
        total_pages = max((count + PAGE_SIZE - 1) // PAGE_SIZE, 1)
        start = (page - 1) * PAGE_SIZE
        return Response({
            "results": [book_json(b) for b in books[start:start + PAGE_SIZE]],
            "page": page,
            "total_pages": total_pages,
            "count": count,
        })

    # POST: create a book
    require_role(request, "librarian")
    data = get_data(request)
    title = str(data.get("title", "")).strip()
    isbn = str(data.get("isbn", "")).strip()
    try:
        copies = int(data.get("copies", 1))
    except (TypeError, ValueError):
        return error("Copies must be a whole number.")

    if not title or not isbn:
        return error("Title and ISBN are required.")
    if copies < 0:
        return error("Copies cannot be negative.")
    if Book.objects.filter(isbn=isbn).exists():
        return error("A book with this ISBN already exists.")

    book = Book.objects.create(title=title, isbn=isbn, copies=copies)
    return Response(book_json(book), status=201)


@api_view(["GET", "PATCH"])
def profile(request):
    require_role(request)
    if request.method == "PATCH":
        data = get_data(request)
        full_name = str(data.get("full_name", "")).strip()
        phone_number = str(data.get("phone_number", "")).strip()
        if not full_name or len(full_name) > 120:
            return error("Full name is required and must be 120 characters or fewer.")
        if not re.fullmatch(r"\+[1-9][0-9]{7,14}", phone_number):
            return error("Enter a complete phone number in international format, including country code (for example, +250788123456).")
        request.user.full_name = full_name
        request.user.phone_number = phone_number
        request.user.save(update_fields=["full_name", "phone_number"])
    return Response({
        "id": str(request.user.id),
        "role": request.user.role,
        "email": request.user.email,
        "full_name": request.user.full_name,
        "phone_number": request.user.phone_number,
        "is_active": request.user.is_active,
        "created_at": request.user.created_at.isoformat(),
    })


@api_view(["GET", "DELETE"])
def book_detail(request, book_id):
    require_role(request)
    book = Book.objects.filter(id=book_id).first()
    if book is None:
        return error("Book not found.", 404)

    if request.method == "GET":
        return Response(book_json(book))

    # DELETE
    require_role(request, "librarian")
    if book.loan_set.filter(returned=False).exists():
        return error("This book is still on loan and cannot be deleted.")
    book.delete()
    return Response(status=204)


# ---------- loans ----------

@api_view(["GET", "POST"])
def loans(request):
    require_role(request)

    if request.method == "GET":
        loans = Loan.objects.select_related("book", "member").order_by("returned", "due_date")
        if request.user.role == "member":
            loans = loans.filter(member=request.user)  # members only see their own
        return Response([loan_json(l) for l in loans])

    # POST: member borrows a book
    require_role(request, "member")
    try:
        book_id = uuid.UUID(str(get_data(request).get("book_id")))
    except (AttributeError, TypeError, ValueError):
        return error("book_id must be a valid UUID.")

    book = Book.objects.filter(id=book_id).first()
    if book is None:
        return error("Book not found.", 404)

    active = Loan.objects.filter(member=request.user, returned=False).count()
    if active >= MAX_ACTIVE_LOANS:
        return error(f"You already have {MAX_ACTIVE_LOANS} books on loan. "
                     "Return one before borrowing another.")

    if book_json(book)["available"] <= 0:
        return error(f"No copies of '{book.title}' are available right now.")

    loan = Loan.objects.create(
        book=book,
        member=request.user,
        due_date=timezone.localdate() + timedelta(days=LOAN_DAYS),
    )
    return Response(loan_json(loan), status=201)


@api_view(["PATCH"])
def return_loan(request, loan_id):
    require_role(request)
    loan = Loan.objects.select_related("book").filter(id=loan_id).first()
    if loan is None:
        return error("Loan not found.", 404)
    if request.user.role == "member" and loan.member_id != request.user.id:
        raise PermissionDenied("You can only return your own loans.")
    if loan.returned:
        return error("This loan was already returned.")

    loan.returned = True
    loan.returned_at = timezone.now()
    loan.save()
    return Response(loan_json(loan))  # includes the fine


# ---------- analytics ----------

@api_view(["GET"])
def most_borrowed(request):
    require_role(request)
    top = Book.objects.annotate(times_borrowed=Count("loan")).order_by("-times_borrowed", "title")[:5]
    return Response([{"id": b.id, "title": b.title, "times_borrowed": b.times_borrowed} for b in top])


@api_view(["GET"])
def librarian_summary(request):
    require_role(request, "librarian")
    return Response({
        "members": Profile.objects.filter(role="member").count(),
        "active_members": Profile.objects.filter(role="member", is_active=True).count(),
        "books": Book.objects.count(),
        "copies": Book.objects.aggregate(total=Sum("copies"))["total"] or 0,
        "active_loans": Loan.objects.filter(returned=False).count(),
        "overdue_loans": Loan.objects.filter(
            returned=False, due_date__lt=timezone.localdate()
        ).count(),
    })


@api_view(["GET"])
def members(request):
    require_role(request, "librarian")
    search = request.query_params.get("search", "").strip()
    try:
        page = max(int(request.query_params.get("page", 1)), 1)
    except ValueError:
        return error("page must be a number.")

    queryset = Profile.objects.filter(role="member").annotate(
        active_loan_count=Count("loan", filter=Q(loan__returned=False))
    ).order_by("full_name", "email")
    if search:
        queryset = queryset.filter(
            Q(full_name__icontains=search)
            | Q(email__icontains=search)
            | Q(phone_number__icontains=search)
        )

    count = queryset.count()
    total_pages = max((count + PAGE_SIZE - 1) // PAGE_SIZE, 1)
    start = (page - 1) * PAGE_SIZE
    results = queryset[start:start + PAGE_SIZE]
    return Response({
        "results": [{
            "id": str(member.id),
            "full_name": member.full_name,
            "email": member.email,
            "phone_number": member.phone_number,
            "is_active": member.is_active,
            "active_loan_count": member.active_loan_count,
            "joined_at": member.created_at.isoformat(),
        } for member in results],
        "page": page,
        "total_pages": total_pages,
        "count": count,
    })


@api_view(["PATCH"])
def member_detail(request, member_id):
    require_role(request, "librarian")
    member = Profile.objects.filter(id=member_id, role="member").first()
    if member is None:
        return error("Member not found.", 404)
    is_active = get_data(request).get("is_active")
    if not isinstance(is_active, bool):
        return error("is_active must be true or false.")
    member.is_active = is_active
    member.save(update_fields=["is_active"])
    return Response({
        "id": str(member.id),
        "full_name": member.full_name,
        "is_active": member.is_active,
    })
