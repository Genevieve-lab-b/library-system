"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function MembersPage() {
  const [members, setMembers] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setMembers(await api("/api/members/?page=" + page + "&search=" + encodeURIComponent(query)));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [page, query]);

  function searchMembers(event) {
    event.preventDefault();
    if (page === 1) setQuery(search.trim());
    else {
      setPage(1);
      setQuery(search.trim());
    }
  }

  async function setMemberStatus(member) {
    const nextStatus = !member.is_active;
    const action = nextStatus ? "reactivate" : "deactivate";
    if (!window.confirm(`Are you sure you want to ${action} ${member.full_name || "this member"}?`)) return;
    setPending(member.id);
    setError("");
    setNotice("");
    try {
      await api("/api/members/" + member.id + "/", {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextStatus }),
      });
      setNotice(`${member.full_name || "Member"} has been ${nextStatus ? "reactivated" : "deactivated"}. Lending history is preserved.`);
      await load();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="account-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Library administration</p>
          <h1>Members</h1>
          <p className="muted">Find members, see their current loans, and manage account access.</p>
        </div>
        <div className="member-header-actions">
          {members && <span className="role-pill">{members.count} registered</span>}
          <a className="button" href="/login?mode=signup">Register a member</a>
        </div>
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <section className="panel members-panel">
        <form className="search-form member-search" role="search" onSubmit={searchMembers}>
          <input aria-label="Search members" placeholder="Search name, email or phone…" value={search} onChange={(event) => setSearch(event.target.value)} />
          <button type="submit">Search</button>
        </form>
        {loading ? <div className="loading-state" role="status">Loading members…</div> : members?.results.length === 0 ? (
          <div className="empty-state">No members match that search.</div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Member</th><th>Phone</th><th>Current loans</th><th>Joined</th><th>Access</th><th></th></tr></thead>
                <tbody>{members.results.map((member) => (
                  <tr key={member.id}>
                    <td><strong>{member.full_name || "Unnamed member"}</strong><span className="table-subtext">{member.email}</span></td>
                    <td>{member.phone_number || "—"}</td>
                    <td>{member.active_loan_count}</td>
                    <td>{new Date(member.joined_at).toLocaleDateString()}</td>
                    <td><span className={"status-pill" + (member.is_active ? " status-active" : " status-inactive")}>{member.is_active ? "Active" : "Deactivated"}</span></td>
                    <td><button className="secondary table-action" disabled={pending === member.id} onClick={() => setMemberStatus(member)}>{pending === member.id ? "Saving…" : member.is_active ? "Deactivate" : "Reactivate"}</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {members.total_pages > 1 && <div className="pagination">
              <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {members.page} of {members.total_pages}</span>
              <button className="secondary" disabled={page >= members.total_pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>}
          </>
        )}
      </section>
      <p className="muted member-retention-note">Deactivation blocks future app access and borrowing but preserves the member’s profile and loan history.</p>
    </div>
  );
}
