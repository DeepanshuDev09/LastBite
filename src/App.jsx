import React from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import Browse from "./pages/customer/Browse.jsx";
import ListingDetail from "./pages/customer/ListingDetail.jsx";
import MyBooking from "./pages/customer/MyBooking.jsx";
import AddListing from "./pages/seller/AddListing.jsx";
import Orders from "./pages/seller/Orders.jsx";
import VerifyCode from "./pages/seller/VerifyCode.jsx";
import Donations from "./pages/ngo/Donations.jsx";
import { AppProvider, useApp } from "./context/AppContext.jsx";
import "./styles.css";

function Shell() {
  const { currentUser, users, switchUser } = useApp();
  const links = [
    ["Browse food", "/"],
    ["My booking", "/bookings/latest"],
    ["Add a listing", "/seller/listings/new"],
    ["Seller orders", "/seller/orders"],
    ["Verify pickup", "/seller/verify"],
    ["NGO donations", "/ngo/donations"],
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="LastBite home">
          <span className="brand-mark">L</span>
          <span>lastbite<span className="brand-dot">.</span></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          {links.map(([label, to]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <label className="user-select">
          <span>Demo user</span>
          <select aria-label="Switch demo user" value={currentUser.id} onChange={(event) => switchUser(event.target.value)}>
            {users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.role}</option>)}
          </select>
        </label>
      </header>
      <main className="page-content">
        <Routes>
          <Route path="/" element={<Browse />} />
          <Route path="/listings/:listingId" element={<ListingDetail />} />
          <Route path="/bookings/:bookingId" element={<MyBooking />} />
          <Route path="/seller/listings/new" element={<AddListing />} />
          <Route path="/seller/orders" element={<Orders />} />
          <Route path="/seller/verify" element={<VerifyCode />} />
          <Route path="/ngo/donations" element={<Donations />} />
          <Route path="*" element={<Browse />} />
        </Routes>
      </main>
      <footer className="footer">Good food deserves another chance. <span>Made for your neighbourhood.</span></footer>
    </div>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
