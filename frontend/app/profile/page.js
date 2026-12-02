"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const account = await api("/api/profile/");
      const [accountLoans, librarianSummary] = await Promise.all([
        api("/api/loans/"),
        account.role === "librarian" ? api("/api/librarian/summary/") : Promise.resolve(null),
      ]);
      setProfile(account);
      setLoans(accountLoans);
      setSummary(librarianSummary);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      const updated = await api("/api/profile/", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: form.get("full_name"),
          phone_number: form.get("phone_number"),
        }),
      });
      setProfile(updated);
      setNotice("Your profile has been updated.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="loading-state" role="status">Loading your library profile…</div>;
  if (error && !profile) return <p className="notice error" role="alert">{error}</p>;

  const activeLoans = loans.filter((loan) => !loan.returned);
  const overdueLoans = activeLoans.filter((loan) => loan.due_date < new Date().toISOString().slice(0, 10));

  return (
    <div className="account-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{profile.role === "librarian" ? "Library administration" : "Your reading space"}</p>
          <h1>{profile.role === "librarian" ? "Library overview" : "My profile"}</h1>
          <p className="muted">
            {profile.role === "librarian"
              ? "A clear view of your collection, members, and lending activity."
              : "Your details, your role, and the books you have out."}
          </p>
        </div>
        <span className="role-pill">{profile.role === "librarian" ? "Librarian" : "Member"}</span>
      </div>

      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}

      {profile.role === "librarian" && summary ? (
        <section className="stat-grid" aria-label="Library statistics">
          <StatCard label="Registered members" value={summary.members} detail={summary.active_members + " active"} icon="♧" />
          <StatCard label="Book titles" value={summary.books} detail={summary.copies + " copies in stock"} icon="▤" />
          <StatCard label="Books on loan" value={summary.active_loans} detail="Currently borrowed" icon="↗" />
          <StatCard label="Overdue loans" value={summary.overdue_loans} detail="Need follow-up" icon="!" />
        </section>
      ) : (
        <section className="stat-grid" aria-label="Your lending statistics">
          <StatCard label="Currently borrowed" value={activeLoans.length} detail="Active loans" icon="▤" />
          <StatCard label="Overdue" value={overdueLoans.length} detail={overdueLoans.length ? "Please arrange a return" : "You’re all caught up"} icon="◷" />
          <StatCard label="Your role" value="Member" detail="Community reader" icon="◉" />
        </section>
      )}

      <div className="profile-columns">
        <section className="panel profile-card">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Account details</p>
              <h2>Personal information</h2>
            </div>
            <span className="avatar large">{(profile.full_name || "U").slice(0, 1).toUpperCase()}</span>
          </div>
          <form onSubmit={saveProfile}>
            <label className="form-field">Full name
              <input name="full_name" defaultValue={profile.full_name} required maxLength={120} />
            </label>
            <label className="form-field">Email address
              <input type="email" value={profile.email} readOnly />
            </label>
            <label className="form-field">Phone number
              <input
                name="phone_number"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="+250788123456"
                title="Enter a complete international number, starting with + and your country code."
                pattern="\\+[1-9][0-9]{7,14}"
                minLength={9}
                maxLength={16}
                defaultValue={profile.phone_number}
                required
              />
              <small className="field-hint">Use international format with country code, for example +250788123456.</small>
            </label>
            <div className="profile-readonly">
              <span>Account role</span>
              <strong>{profile.role === "librarian" ? "Librarian" : "Member"}</strong>
              <small>Roles are assigned by the library administrator.</small>
            </div>
            <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          </form>
        </section>

        <aside className="panel account-guidance">
          <p className="eyebrow">{profile.role === "librarian" ? "Your responsibilities" : "Your membership"}</p>
          <h2>{profile.role === "librarian" ? "Keep the library in good shape." : "Welcome to your library."}</h2>
          {profile.role === "librarian" ? (
            <>
              <p>As a librarian, you can manage books, review every loan, and support registered members.</p>
              <a className="text-link" href="/members">Manage members <span aria-hidden="true">→</span></a>
              <a className="text-link" href="/loans">Review all loans <span aria-hidden="true">→</span></a>
              <a className="text-link" href="/catalog">Manage book stock <span aria-hidden="true">→</span></a>
            </>
          ) : (
            <>
              <p>Browse available books, borrow up to three at a time, and return them by the due date.</p>
              <a className="text-link" href="/catalog">Explore the catalogue <span aria-hidden="true">→</span></a>
              <a className="text-link" href="/loans">See your loans <span aria-hidden="true">→</span></a>
            </>
          )}
          <div className="joined-note">Member since {new Date(profile.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long" })}</div>
        </aside>
      </div>
    </div>
  );
}

function StatCard({ label, value, detail, icon }) {
  return (
    <article className="stat-card">
      <span className="stat-icon" aria-hidden="true">{icon}</span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  );
}
