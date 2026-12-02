"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "../../../lib/api";

export default function BookDetailPage() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api("/api/books/" + id + "/"), api("/api/profile/")])
      .then(([bookData, profile]) => {
        setBook(bookData);
        setRole(profile.role);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleDelete() {
    if (!confirm("Delete this book?")) return;
    setError("");
    try {
      await api("/api/books/" + id + "/", { method: "DELETE" });
      window.location.href = "/";
    } catch (e) {
      setError(e.message);
    }
  }

  if (loading) return <div className="loading-state" role="status">Loading book details…</div>;

  return (
    <>
      <p><a href="/catalog">← Back to the collection</a></p>
      {error && <p className="notice error" role="alert">Error: {error}</p>}
      {book && (
        <article className="detail-card">
          <div className="book-cover cover-2" aria-hidden="true">{book.title}</div>
          <div>
            <p className="eyebrow">From the collection</p>
            <h1>{book.title}</h1>
            <p className="muted">A title available through your community library.</p>
            <div className="detail-facts">
              <div className="detail-fact"><small>ISBN</small><strong>{book.isbn}</strong></div>
              <div className="detail-fact"><small>Copies available</small><strong>{book.available} of {book.copies}</strong></div>
            </div>
            {role === "librarian" && (
              <div className="detail-actions">
                <button className="secondary" onClick={handleDelete}>Delete book</button>
              </div>
            )}
          </div>
        </article>
      )}
    </>
  );
}
