import React from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";

const roleHome = {
  customer: "/customer",
  seller: "/seller",
  ngo: "/ngo",
};

export default function RequireRole({ role }) {
  const { authReady, authError, profile, profileLoading, user } = useApp();
  const location = useLocation();

  if (!authReady || (user && profileLoading)) return <p className="notice">Loading your account…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (authError || !profile) {
    return (
      <section className="auth-card">
        <h1>Account unavailable</h1>
        <p role="alert" className="notice error">{authError || "Your account profile could not be found."}</p>
        <Link className="button" to="/login">Back to login</Link>
      </section>
    );
  }
  if (profile.role !== role) return <Navigate to={roleHome[profile.role] ?? "/"} replace />;
  return <Outlet />;
}
