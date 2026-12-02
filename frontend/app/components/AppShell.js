"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";

const memberLinks = [
  { href: "/profile", label: "My profile", icon: "◉" },
  { href: "/catalog", label: "Browse books", icon: "▤" },
  { href: "/loans", label: "My loans", icon: "↗" },
];

const librarianLinks = [
  { href: "/profile", label: "Overview", icon: "⌂" },
  { href: "/catalog", label: "Book catalogue", icon: "▤" },
  { href: "/loans", label: "Loans", icon: "↗" },
  { href: "/members", label: "Members", icon: "♧" },
  { href: "/books/new", label: "Add a book", icon: "+" },
];

export default function AppShell({ children }) {
  const pathname = usePathname();
  const isPublic = pathname === "/" || pathname === "/login";
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);
  const [accountError, setAccountError] = useState("");

  useEffect(() => {
    let active = true;

    async function syncSession(nextSession) {
      if (!active) return;
      setSession(nextSession);
      setProfile(null);
      setAccountError("");

      if (nextSession) {
        try {
          const account = await api("/api/profile/");
          if (active) setProfile(account);
        } catch (error) {
          if (active) setAccountError(error.message);
        }
      }

      if (active) setChecking(false);
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setAccountError(error.message);
        setChecking(false);
        return;
      }
      syncSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      syncSession(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!checking && !isPublic && !session) window.location.replace("/login");
  }, [checking, isPublic, session]);

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAccountError(error.message);
      return;
    }
    window.location.replace("/");
  }

  const showSidebar = !isPublic && Boolean(session);
  const links = profile?.role === "librarian" ? librarianLinks : memberLinks;

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">B</span>
            <span>Open Shelf<small>Community library</small></span>
          </a>
          <nav className="site-nav" aria-label="Main navigation">
            {session ? (
              <div className="header-account">
                <a className="header-profile-link" href="/profile" aria-label="Open my profile">
                  <span className="avatar header-avatar">
                    {(profile?.full_name || session.user.email || "U").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="header-profile-copy">
                    <strong>{profile?.full_name || "My profile"}</strong>
                    <small>{profile?.role || "Account"}</small>
                  </span>
                </a>
                <button className="secondary header-logout" onClick={logout}>Sign out</button>
              </div>
            ) : (
              <>
                <a href="/">Home</a>
                <a href="/login">Sign in</a>
              </>
            )}
          </nav>
        </div>
      </header>

      {showSidebar ? (
        <div className="account-layout">
          <aside className="account-sidebar" aria-label="Account navigation">
            <div className="sidebar-identity">
              <span className="avatar">{(profile?.full_name || session.user.email || "U").slice(0, 1).toUpperCase()}</span>
              <span className="sidebar-name">{profile?.full_name || session.user.email}</span>
              <span className="role-badge">{profile?.role || "Verifying role…"}</span>
            </div>
            <p className="sidebar-caption">YOUR WORKSPACE</p>
            <nav className="sidebar-nav">
              {links.map((link) => (
                <a
                  className={"sidebar-link" + (pathname === link.href ? " active" : "")}
                  href={link.href}
                  key={link.href}
                  aria-current={pathname === link.href ? "page" : undefined}
                >
                  <span aria-hidden="true">{link.icon}</span>{link.label}
                </a>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <span>Open Shelf Library</span>
              <button className="sidebar-signout" onClick={logout}>Sign out</button>
            </div>
          </aside>
          <main className="page-shell account-main">
            {accountError ? (
              <section className="form-card access-error">
                <p className="eyebrow">Account access</p>
                <h1>We can’t load your library profile.</h1>
                <p className="notice error" role="alert">{accountError}</p>
                <button onClick={logout}>Sign out</button>
              </section>
            ) : !profile || checking ? (
              <div className="loading-state" role="status">Preparing your library workspace…</div>
            ) : children}
          </main>
        </div>
      ) : (
        <main className="page-shell public-main">{children}</main>
      )}
      <footer className="footer">A little more reading, a little more community.</footer>
    </>
  );
}
