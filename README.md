# Library Book Lending System

Supabase (database + login) · Django + DRF (API) · Next.js (frontend)

The browser talks to Supabase **only to log in**. All book/loan data goes **Browser → Django → Supabase**.

```
schema.sql            database tables, sample data, overdue_loans view
profile_upgrade.sql   add profile fields to an existing Supabase project
backend/              Django API
frontend/             Next.js pages (landing, member and librarian workspaces, catalogue)
NOTES.md              learning notes (you fill in the answers)
```

## 1. Database (Supabase)
1. Create a project at supabase.com.
2. **SQL Editor → New query**, paste all of `schema.sql`, click **Run**.
3. **Table Editor**: `books` has 10 rows.

If you already ran the old schema, run `profile_upgrade.sql` once instead of rerunning `schema.sql`.
Signup email, full name, phone number, and active status are stored in `profiles`.

## 2. Backend (Django)
```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # then fill it in (see comments inside)
python manage.py runserver        # API on http://localhost:8000
```
Do **not** run `makemigrations`/`migrate`: `schema.sql` already made the tables.

Run the Django tests (they use a temporary SQLite database, not Supabase):
```bash
python manage.py test
```

### API
| Method | URL | Who |
|---|---|---|
| GET | `/api/profile/` | logged in |
| PATCH | `/api/profile/` `{"full_name","phone_number"}` | logged in |
| GET | `/api/librarian/summary/` | librarian |
| GET | `/api/members/?page=1&search=name` | librarian |
| PATCH | `/api/members/<uuid>/` `{"is_active": false}` | librarian |
| GET | `/api/books/?page=1&search=hobbit` | logged in |
| POST | `/api/books/` `{"title","isbn","copies"}` | librarian |
| GET / DELETE | `/api/books/<uuid>/` | logged in / librarian |
| GET | `/api/loans/` (members see only their own) | logged in |
| POST | `/api/loans/` `{"book_id": "book-uuid"}` | member |
| PATCH | `/api/loans/<uuid>/` (returns the loan, shows the fine) | owner or librarian |
| GET | `/api/analytics/most-borrowed/` | logged in |

Rules: max **3 active loans** per member, loan period 14 days, fine = **days late × R5**.
Errors: 400 bad input, 401 no/invalid token, 403 wrong role, 404 not found. They come back as `{"error": "..."}` (or `{"detail": "..."}` for 401/403).

## 3. Frontend (Next.js)
```bash
cd frontend
npm install
cp .env.local.example .env.local  # fill in Supabase URL + anon key
npm run dev                       # http://localhost:3000
npm run build                     # production build (Webpack)
```
Opening http://localhost:3000 shows the public **landing page**. Sign up with full name, email, phone number in international E.164 format (for example `+250788123456`), and password; signup returns to the sign-in form rather than leaving the new account signed in. Incomplete or local-only phone numbers are rejected by the form, Django, and the signup trigger. All new accounts are members by default. After sign-in, members and librarians land on their profile dashboard, with role-specific navigation.

## 4. Roles
Everyone who signs up is a `member`. A member borrows and returns books and can edit their own contact details. Librarians manage the collection, view all loans and members, and can deactivate/reactivate member access without deleting lending history.

To make the initial account a librarian, run in the Supabase SQL Editor:
```sql
update profiles set role = 'librarian'
where id = (select id from auth.users where email = 'you@example.com');
```
To allow immediate signup without email confirmation, switch **Confirm email** off under **Authentication → Sign In / Providers → Email** in the Supabase dashboard. This is a project-level setting and cannot be changed by the frontend. New signups never choose their own role; an administrator assigns librarian access.

## 5. Deploy the frontend to Vercel (checklist)
- [ ] Push the project to GitHub.
- [ ] Deploy Django somewhere public first (e.g. Render: root `backend`, build `pip install -r requirements.txt`, start `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`). Add the backend `.env` values as environment variables, with `DEBUG=0`, `ALLOWED_HOSTS=<your-api-domain>`, and `FRONTEND_URL=https://<your-app>.vercel.app`.
- [ ] Vercel → **Add New Project** → import the repo → set **Root Directory** to `frontend`.
- [ ] In Vercel, add the env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL=https://<your-api-domain>`, then click **Deploy**.
- [ ] Supabase → **Authentication → URL Configuration**: set Site URL to your Vercel URL.
- [ ] Open the Vercel URL, log in, and borrow a book to check it works.
