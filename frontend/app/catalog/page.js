"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { api } from "../../lib/api";

export default function BooksPage() {
  const [email, setEmail] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [books, setBooks] = useState(null); // { results, page, total_pages }
  const [loans, setLoans] = useState([]);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [pendingBook, setPendingBook] = useState(null);
  const [pendingLoan, setPendingLoan] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) window.location.href = "/login";
      else {
        setEmail(data.session.user.email);
        setAuthReady(true);
      }
    });
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [bookResults, memberLoans, profile] = await Promise.all([
        api("/api/books/?page=" + page + "&search=" + encodeURIComponent(search)),
        api("/api/loans/"),
        api("/api/profile/"),
      ]);
      setBooks(bookResults);
      setLoans(memberLoans);
      setRole(profile.role);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (email) load();
  }, [email, page]);

  function handleSearch(e) {
    e.preventDefault();
    if (page === 1) load();
    else setPage(1); // changing page triggers load()
  }

  async function borrow(bookId) {
    setMessage("");
    setMessageIsError(false);
    setPendingBook(bookId);
    try {
      const loan = await api("/api/loans/", { method: "POST", body: JSON.stringify({ book_id: bookId }) });
      setMessage("Borrowed '" + loan.book_title + "'. Due " + loan.due_date + ".");
      await load();
    } catch (e) {
      setMessage("Could not borrow: " + e.message);
      setMessageIsError(true);
    } finally {
      setPendingBook(null);
    }
  }

  async function returnBook(loanId) {
    setMessage("");
    setMessageIsError(false);
    setPendingLoan(loanId);
    try {
      const loan = await api("/api/loans/" + loanId + "/", { method: "PATCH" });
      setMessage("Returned '" + loan.book_title + "'. Fine: R" + loan.fine);
      await load();
    } catch (e) {
      setMessage("Could not return: " + e.message);
      setMessageIsError(true);
    } finally {
      setPendingLoan(null);
    }
  }

  if (!authReady) return <div className="loading-state" role="status">Checking your library account…</div>;

  const activeLoans = loans.filter((l) => !l.returned);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Good stories, shared</p>
          <h1>Find your next<br />favorite book.</h1>
          <p>Explore the shelves, borrow something new, and keep track of the stories you take home.</p>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="hero-book"><span>Stories<br />worth<br />sharing</span></div></div>
      </section>

      {message && <p className={"notice" + (messageIsError ? " error" : "")} role={messageIsError ? "alert" : "status"}>{message}</p>}
      {error && <p className="notice error" role="alert">Couldn’t load your library: {error}</p>}

      <section className="catalog-section" aria-labelledby="catalog-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">The collection</p>
            <h2 id="catalog-title">Browse the shelves</h2>
            <p className="muted">A good book is even better when it’s shared.</p>
          </div>
          {role === "librarian" ? (
            <a className="button" href="/books/new">Add a book</a>
          ) : books && (
            <span className="catalog-count">{books.count} {books.count === 1 ? "title" : "titles"}</span>
          )}
        </div>

        <form className="search-form" onSubmit={handleSearch} role="search">
          <input
            aria-label="Search books by title"
            placeholder="Search by title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit">Search</button>
        </form>

        {loading && <div className="loading-state" role="status">Finding books on the shelves…</div>}
        {!loading && !error && books && books.results.length === 0 && (
          <div className="empty-state">No books found. Try another title or clear your search.</div>
        )}

        {!loading && !error && books && books.results.length > 0 && (
          <>
            <div className="book-grid">
              {books.results.map((book, index) => (
                <article className="book-card" key={book.id}>
                  <a
                    className={"book-cover cover-" + (index % 5)}
                    href={"/books/" + book.id}
                    aria-label={"View " + book.title}
                  >
                    {book.title}
                  </a>
                  <div className="book-info">
                    <h3><a href={"/books/" + book.id}>{book.title}</a></h3>
                    <span className="book-isbn">ISBN {book.isbn}</span>
                    <span className={"availability" + (book.available <= 0 ? " unavailable" : "")}>
                      {book.available > 0 ? book.available + " available" : "All copies borrowed"}
                    </span>
                    {role === "member" && (
                      <button
                        onClick={() => borrow(book.id)}
                        disabled={book.available <= 0 || pendingBook === book.id}
                      >
                        {pendingBook === book.id ? "Borrowing…" : book.available > 0 ? "Borrow book" : "Unavailable"}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <div className="pagination" aria-label="Book pages">
              <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {books.page} of {books.total_pages}</span>
              <button className="secondary" disabled={page >= books.total_pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </>
        )}
      </section>

      <section className="loan-section" aria-labelledby="loans-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{role === "librarian" ? "Library activity" : "Your reading list"}</p>
            <h2 id="loans-title">{role === "librarian" ? "Active loans" : "Books you’ve borrowed"}</h2>
          </div>
          {!loading && <span className="catalog-count">{activeLoans.length} currently on loan</span>}
        </div>
        {loading ? <p className="muted">Loading your loans…</p> : activeLoans.length === 0 ? (
          <p className="muted">{role === "librarian" ? "There are no active loans." : "Nothing on loan right now. Find a book to get started."}</p>
        ) : (
          <ul className="loan-list">
            {activeLoans.map((loan) => (
              <li className="loan-item" key={loan.id}>
                <div>
                  <span className="loan-title">{loan.book_title}</span>
                  <span className="loan-meta">Due {loan.due_date} · Fine so far R{loan.fine}</span>
                </div>
                <button
                  className="secondary"
                  onClick={() => returnBook(loan.id)}
                  disabled={pendingLoan === loan.id}
                >
                  {pendingLoan === loan.id ? "Returning…" : "Return"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
