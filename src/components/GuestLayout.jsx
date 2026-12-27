import React from "react";
import { Link, Outlet } from "react-router-dom";

export default function GuestLayout() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="LastBite home">
          <span className="brand-mark">L</span>
          <span>lastbite<span className="brand-dot">.</span></span>
        </Link>
        <nav className="main-nav" aria-label="Guest navigation">
          <span className="nav-link active">Browsing as guest</span>
        </nav>
        <div className="account-menu">
          <Link className="text-button" to="/login">Log in</Link>
          <Link className="button" to="/signup">Sign up</Link>
        </div>
      </header>
      <main className="page-content"><Outlet /></main>
      <footer className="footer">Good food, fairly shared. <span>LastBite</span></footer>
    </div>
  );
}
