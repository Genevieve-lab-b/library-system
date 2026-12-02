"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") {
      setIsSignUp(true);
    }
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    // The ONLY place the browser talks to Supabase: logging in.
    try {
      const { data, error } = isSignUp
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                full_name: fullName.trim(),
                phone_number: phoneNumber.trim(),
              },
            },
          })
        : await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        setMessageIsError(true);
        const isRateLimited = isSignUp && (
          error.status === 429 || /security purposes|rate limit/i.test(error.message)
        );
        if (isRateLimited) {
          const waitSeconds = error.message.match(/(\d+)\s+seconds?/i)?.[1];
          setMessage(
            "Sign-up requests are temporarily limited. " +
            (waitSeconds ? `Wait ${waitSeconds} seconds before trying again. ` : "Please wait before trying again. ") +
            "If you already created an account, choose Sign in below."
          );
        } else {
          setMessage(error.message);
        }
      } else if (isSignUp) {
        setMessageIsError(false);
        if (data.session) await supabase.auth.signOut();
        setPassword("");
        setMessage("Account created. Please sign in with your email and password.");
        setIsSignUp(false);
      } else {
        window.location.href = "/profile";
      }
    } catch (error) {
      setMessageIsError(true);
      const reason = error instanceof Error ? error.message : String(error);
      setMessage("Authentication request failed: " + reason);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="form-layout">
      <aside className="form-aside">
        <p className="eyebrow">Welcome to Open Shelf</p>
        <h1>A library that brings readers together.</h1>
        <p>Sign in to browse the collection, borrow books, and keep your reading close at hand.</p>
        <ul>
          <li>Members borrow and manage their own books</li>
          <li>Librarians care for the collection and members</li>
          <li>Your account shows your role and library activity</li>
        </ul>
      </aside>

      <section className="form-card">
        <p className="eyebrow">{isSignUp ? "Join the community" : "Your reading starts here"}</p>
        <h1>{isSignUp ? "Create your account" : "Welcome back"}</h1>
        <p className="muted">{isSignUp ? "Create an account to start borrowing." : "Sign in to continue to your library."}</p>

        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <>
              <label className="form-field">Full name
                <input type="text" autoComplete="name" value={fullName} required minLength={2} maxLength={120}
                  onChange={(e) => setFullName(e.target.value)} />
              </label>
              <label className="form-field">Phone number
                <input
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+250788123456"
                  title="Enter a complete international number, starting with + and your country code."
                  pattern="\\+[1-9][0-9]{7,14}"
                  minLength={9}
                  maxLength={16}
                  value={phoneNumber}
                  required
                  onChange={(e) => setPhoneNumber(e.target.value)} />
                <small className="field-hint">Include +, your country code, and the complete number. Example: +250788123456</small>
              </label>
            </>
          )}
          <label className="form-field">Email address
            <input type="email" autoComplete="email" value={email} required
              onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="form-field">Password
            <input type="password" autoComplete={isSignUp ? "new-password" : "current-password"}
              value={password} required minLength={6} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
          </button>
        </form>

        {message && <p className={"notice" + (messageIsError ? " error" : "")} role={messageIsError ? "alert" : "status"}>{message}</p>}

        <p className="form-switch">
          {isSignUp ? "Already have an account? " : "New to Open Shelf? "}
          <button type="button" onClick={() => { setIsSignUp(!isSignUp); setMessage(""); setMessageIsError(false); }}>
            {isSignUp ? "Sign in" : "Create an account"}
          </button>
        </p>
      </section>
    </div>
  );
}
