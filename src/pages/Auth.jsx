import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { isSupabaseConfigured } from "../services/supabase.js";

const roleHome = { customer: "/customer", seller: "/seller", ngo: "/ngo" };

export function Login() {
  const { authError, authReady, currentUser, profileLoading, signIn, user } = useApp();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authReady && user && currentUser && !profileLoading) {
      navigate(roleHome[currentUser.role] ?? "/", { replace: true });
    }
  }, [authReady, currentUser, navigate, profileLoading, user]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const profile = await signIn(String(form.get("email")), String(form.get("password")));
      navigate(roleHome[profile.role] ?? "/", { replace: true });
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="eyebrow">Welcome back</span>
        <h1>Log in to LastBite</h1>
        {!isSupabaseConfigured && <p role="alert" className="notice error">Add your Supabase URL and anon key to .env.local to enable accounts.</p>}
        {authError && <p role="alert" className="notice error">{authError}</p>}
        <form className="form-stack" onSubmit={submit}>
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p role="alert" className="notice error">{error}</p>}
          <button className="button" type="submit" disabled={!isSupabaseConfigured || !authReady || submitting}>
            {submitting ? "Logging in…" : "Log in"}
          </button>
        </form>
        <p className="auth-switch">New to LastBite? <Link to="/signup">Create an account</Link></p>
      </div>
    </section>
  );
}

export function Signup() {
  const { authError, authReady, currentUser, profileLoading, signUp, user } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(searchParams.get("role") === "seller" ? "seller" : "customer");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authReady && user && currentUser && !profileLoading) {
      navigate(roleHome[currentUser.role] ?? "/", { replace: true });
    }
  }, [authReady, currentUser, navigate, profileLoading, user]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await signUp({
        email: String(form.get("email")),
        password: String(form.get("password")),
        role,
        shopName: String(form.get("shop_name") ?? "").trim(),
        fssaiNumber: String(form.get("fssai_number") ?? "").trim(),
      });
      if (result.profile) {
        navigate(roleHome[result.profile.role] ?? "/", { replace: true });
      } else {
        setMessage("Check your email to confirm your account, then log in.");
      }
    } catch (signupError) {
      setError(signupError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="eyebrow">Join your neighbourhood</span>
        <h1>Create an account</h1>
        {!isSupabaseConfigured && <p role="alert" className="notice error">Add your Supabase URL and anon key to .env.local to enable accounts.</p>}
        {authError && <p role="alert" className="notice error">{authError}</p>}
        <form className="form-stack" onSubmit={submit}>
          <label>Account type
            <select value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="customer">Customer</option>
              <option value="seller">Seller</option>
            </select>
          </label>
          {role === "seller" && <>
            <label>Shop name<input name="shop_name" autoComplete="organization" required /></label>
            <label>FSSAI number<input name="fssai_number" required /></label>
          </>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete="new-password" minLength="8" required /></label>
          {error && <p role="alert" className="notice error">{error}</p>}
          {message && <p role="status" className="notice">{message}</p>}
          <button className="button" type="submit" disabled={!isSupabaseConfigured || !authReady || submitting}>
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="auth-switch">Want to look around first? <Link to="/browse">Visit as guest</Link></p>
        <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
        <p className="muted">NGO accounts are created by the LastBite team.</p>
      </div>
    </section>
  );
}
