"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function LoansPage() {
  const [loans, setLoans] = useState([]);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(null);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [account, loanResults] = await Promise.all([
        api("/api/profile/"),
        api("/api/loans/"),
      ]);
      setRole(account.role);
      setLoans(loanResults);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function returnLoan(loan) {
    setPending(loan.id);
    setNotice("");
    setError("");
    try {
      const result = await api("/api/loans/" + loan.id + "/", { method: "PATCH" });
      setNotice("Returned “" + result.book_title + "”. Fine: R" + result.fine + ".");
      await load();
    } catch (returnError) {
      setError(returnError.message);
    } finally {
      setPending(null);
    }
  }

  const activeLoans = loans.filter((loan) => !loan.returned);
  const history = loans.filter((loan) => loan.returned);

  return (
    <div className="account-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{role === "librarian" ? "Circulation desk" : "Your reading"} </p>
          <h1>{role === "librarian" ? "Library loans" : "My loans"}</h1>
          <p className="muted">{role === "librarian" ? "Track who has each book and what needs to come back." : "See due dates, current fines, and your return history."}</p>
        </div>
        <span className="role-pill">{activeLoans.length} active</span>
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      {loading ? <div className="loading-state" role="status">Loading loans…</div> : (
        <>
          <section className="panel loans-panel">
            <div className="panel-heading">
              <div><p className="eyebrow">Out right now</p><h2>Active loans</h2></div>
              <span className="catalog-count">{activeLoans.length} books</span>
            </div>
            {activeLoans.length === 0 ? <div className="empty-state">No active loans at the moment.</div> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr>
                    <th>Book</th>
                    {role === "librarian" && <th>Member</th>}
                    <th>Due date</th><th>Fine so far</th><th>Status</th><th></th>
                  </tr></thead>
                  <tbody>{activeLoans.map((loan) => {
                    const overdue = loan.due_date < new Date().toISOString().slice(0, 10);
                    return <tr key={loan.id}>
                      <td><strong>{loan.book_title}</strong></td>
                      {role === "librarian" && <td>{loan.member_name || "Member"}<span className="table-subtext">{loan.member_email}</span></td>}
                      <td>{loan.due_date}</td>
                      <td>R{loan.fine}</td>
                      <td><span className={"status-pill" + (overdue ? " status-overdue" : " status-active")}>{overdue ? "Overdue" : "On loan"}</span></td>
                      <td><button className="secondary table-action" disabled={pending === loan.id} onClick={() => returnLoan(loan)}>{pending === loan.id ? "Returning…" : "Return"}</button></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
            )}
          </section>
          <section className="panel loans-panel">
            <div className="panel-heading"><div><p className="eyebrow">Completed</p><h2>Return history</h2></div><span className="catalog-count">{history.length} returned</span></div>
            {history.length === 0 ? <p className="muted">Returned books will appear here.</p> : (
              <ul className="history-list">{history.map((loan) => (
                <li key={loan.id}><span><strong>{loan.book_title}</strong>{role === "librarian" && <small>{loan.member_name} · {loan.member_email}</small>}</span><span className="status-pill status-returned">Returned · fine R{loan.fine}</span></li>
              ))}</ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
