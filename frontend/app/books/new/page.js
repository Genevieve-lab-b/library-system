"use client";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

export default function NewBookPage() {
  const [role, setRole] = useState(null);
  const [checkingRole, setCheckingRole] = useState(true);
  const [title, setTitle] = useState("");
  const [isbn, setIsbn] = useState("");
  const [copies, setCopies] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/profile/")
      .then((profile) => setRole(profile.role))
      .catch((e) => setError(e.message))
      .finally(() => setCheckingRole(false));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const book = await api("/api/books/", {
        method: "POST",
        body: JSON.stringify({ title, isbn, copies: Number(copies) }),
      });
      window.location.href = "/books/" + book.id;
    } catch (e) {
      setError(e.message); // e.g. "Only a librarian can do this."
      setLoading(false);
    }
  }

  if (checkingRole) return <div className="loading-state" role="status">Checking librarian access…</div>;
  if (role !== "librarian") {
    return (
      <section className="form-card">
        <p className="eyebrow">Library collection</p>
        <h1>Librarian access required</h1>
        <p className="muted">{error || "Only a librarian can add books to the collection."}</p>
        <a className="button secondary" href="/catalog">Back to the collection</a>
      </section>
    );
  }

  return (
    <div className="form-layout">
      <aside className="form-aside">
        <p className="eyebrow">Grow the collection</p>
        <h1>Every new book opens a new door.</h1>
        <p>Add a title to the shelves so readers can discover and borrow it.</p>
      </aside>
      <section className="form-card">
        <p className="eyebrow">Library collection</p>
        <h1>Add a book</h1>
        <p className="muted">Enter the book details below.</p>
        <form onSubmit={handleSubmit}>
          <label className="form-field">Book title
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label className="form-field">ISBN
            <input value={isbn} onChange={(e) => setIsbn(e.target.value)} required />
          </label>
          <label className="form-field">Number of copies
            <input type="number" min="0" step="1" value={copies}
              onChange={(e) => setCopies(e.target.value)} required />
          </label>
          <button type="submit" disabled={loading}>{loading ? "Saving…" : "Save book"}</button>
        </form>
        {error && <p className="notice error" role="alert">Error: {error}</p>}
      </section>
    </div>
  );
}
