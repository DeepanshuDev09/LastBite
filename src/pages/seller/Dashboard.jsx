import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import { getSellerDashboardMetrics } from "../../services/dashboard.js";

const formatRupees = (amount) => `₹${Number(amount).toLocaleString("en-IN")}`;

export default function SellerDashboard() {
  const { currentUser } = useApp();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getSellerDashboardMetrics()
      .then((data) => { if (active) setMetrics(data); })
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
      {!loading && !error && metrics && <>
        <div className="dashboard-metrics">
          <article className="dashboard-metric panel">
            <span className="muted">Meals sold</span>
            <strong className="dashboard-value">{metrics.meals_sold}</strong>
            <span className="muted">Completed bookings</span>
          </article>
          <article className="dashboard-metric panel">
            <span className="muted">Meals donated</span>
            <strong className="dashboard-value">{metrics.meals_donated}</strong>
            <span className="muted">Collected donation quantity · separate from sales</span>
          </article>
          <article className="dashboard-metric panel">
            <span className="muted">Revenue (mock)</span>
            <strong className="dashboard-value">{formatRupees(metrics.revenue)}</strong>
            <span className="muted">Sum of locked prices on completed bookings; payments are mock</span>
          </article>
          <article className="dashboard-metric panel">
            <span className="muted">Your listings</span>
            <strong className="dashboard-value">{metrics.listing_count}</strong>
            <Link to="/seller/listings">Review listings <span aria-hidden="true">→</span></Link>
          </article>
        </div>
        <div className="dashboard-actions">
          <Link className="button" to="/seller/listings/new">Add a listing</Link>
          <Link className="button secondary" to="/seller/orders">Review reservations</Link>
        </div>
      </>}
      {!loading && !error && metrics?.listing_count === 0 && (
        <div className="empty-state dashboard-empty">You have not listed any food yet. <Link to="/seller/listings/new">Create your first listing</Link>.</div>
      )}
    </section>
  );
}
