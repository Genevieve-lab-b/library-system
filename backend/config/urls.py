from django.urls import path
from library import views

urlpatterns = [
    path("api/profile/", views.profile),
    path("api/librarian/summary/", views.librarian_summary),
    path("api/members/", views.members),
    path("api/members/<uuid:member_id>/", views.member_detail),
    path("api/books/", views.books),
    path("api/books/<uuid:book_id>/", views.book_detail),
    path("api/loans/", views.loans),
    path("api/loans/<uuid:loan_id>/", views.return_loan),
    path("api/analytics/most-borrowed/", views.most_borrowed),
]
