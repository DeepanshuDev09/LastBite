import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";

const navigation = {
  customer: [
    ["Dashboard", "/customer"],
    ["Browse food", "/customer/browse"],
    ["My bookings", "/customer/bookings/latest"],
  ],
  seller: [
    ["Dashboard", "/seller"],
    ["Shop location", "/seller/location"],
    ["Add listing", "/seller/listings/new"],
    ["My listings", "/seller/listings"],
    ["Reservations", "/seller/orders"],
    ["Verify pickup", "/seller/verify"],
    ["Ratings", "/seller/ratings"],
  ],
  ngo: [
    ["Donations", "/ngo"],
  ],
};

export default function RoleLayout({ role }) {
  const { currentUser, signOut } = useApp();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  async function logout() {
    setError("");
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (signOutError) {
      setError(signOutError.message);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="LastBite home">
          <span className="brand-mark">L</span>
          <span>lastbite<span className="brand-dot">.</span></span>
        </Link>
        <nav className="main-nav" aria-label={`${role} navigation`}>
          {navigation[role].map(([label, to]) => (
            <NavLink key={to} to={to} end={to === `/${role}`} className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="account-menu">
          <span>{currentUser?.display_name}</span>
          <button className="text-button" type="button" onClick={logout}>Log out</button>
        </div>
      </header>
      <main className="page-content"><Outlet /></main>
      {error && <p role="alert" className="notice error signout-error">{error}</p>}
      <footer className="footer">Good food, fairly shared. <span>LastBite</span></footer>
    </div>
  );
}
