import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import { getCustomerDashboardMetrics } from "../../services/dashboard.js";

const formatRupees = (amount) => `₹${Number(amount).toLocaleString("en-IN")}`;

export default function CustomerDashboard() {
  const { currentUser } = useApp();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getCustomerDashboardMetrics()
      .then((data) => { if (active) setMetrics(data); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currentUser.id]);

  return (
    <section>
      <span className="eyebrow">Customer dashboard</span>
      <h1>Welcome, {currentUser.display_name}</h1>
      <p className="intro">Your meals and savings, based on completed bookings.</p>
      {loading && <p role="status" className="notice">Loading your dashboard…</p>}
      {error && <p role="alert" className="notice error">{error}</p>}
      {!loading && !error && metrics && (
        <>
          <div className="dashboard-metrics">
            <article className="dashboard-metric panel">
              <span className="muted">Meals purchased</span>
              <strong className="dashboard-value">{metrics.meals_purchased}</strong>
              <span className="muted">Completed bookings</span>
            </article>
            <article className="dashboard-metric panel">
              <span className="muted">Savings</span>
              <strong className="dashboard-value">{formatRupees(metrics.savings)}</strong>
              <span className="muted">Original value minus locked prices</span>
            </article>
          </div>
          <div className="dashboard-actions">
            <Link className="button" to="/customer/browse">Browse food</Link>
            <Link className="button secondary" to="/customer/bookings/latest">View my bookings</Link>
          </div>
        </>
      )}
    </section>
  );
}
