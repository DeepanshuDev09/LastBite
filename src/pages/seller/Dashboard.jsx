import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import { getSellerListings } from "../../services/listings.js";

export default function Dashboard() {
  const { currentUser } = useApp();
  const [listingCount, setListingCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getSellerListings(currentUser.id)
      .then((listings) => { if (active) setListingCount(listings.length); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currentUser.id]);

  return (
    <section>
      <span className="eyebrow">Seller dashboard</span>
      <h1>Welcome, {currentUser.shop_name}</h1>
      <p className="intro">Turn today's surplus into someone's favourite meal.</p>
      {loading && <p role="status" className="notice">Loading your seller dashboard…</p>}
      {error && <p role="alert" className="notice error">{error}</p>}
      <div className="dashboard-grid">
        <article className="dashboard-card">
          <span className="dashboard-value">{loading ? "…" : listingCount ?? "—"}</span>
          <span>your listings</span>
          <Link to="/seller/listings">Review listings <span aria-hidden="true">→</span></Link>
        </article>
        <article className="dashboard-card dashboard-feature">
          <span className="eyebrow">Share good food</span>
          <h2>Have surplus today?</h2>
          <p className="muted">Add portions, ingredients, and pickup times for your neighbours.</p>
          <Link className="button" to="/seller/listings/new">Add a listing</Link>
        </article>
      </div>
      {!loading && !error && listingCount === 0 && (
        <div className="empty-state dashboard-empty">You have not listed any food yet. <Link to="/seller/listings/new">Create your first listing</Link>.</div>
      )}
    </section>
  );
}
