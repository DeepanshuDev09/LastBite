import React, { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { getSellerRatings, getSellerRatingSummary } from "../../services/ratings.js";
import { formatDateTime } from "../../utils/time.js";

export default function Ratings() {
  const { currentUser } = useApp();
  const [ratings, setRatings] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getSellerRatings(currentUser.id),
      getSellerRatingSummary(currentUser.id),
    ])
      .then(([items, nextSummary]) => {
        if (!active) return;
        setRatings(items);
        setSummary(nextSummary);
      })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currentUser.id]);

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Customer ratings</h1>
      <p className="intro">Anonymous feedback for completed bookings. Customer identities are not shown.</p>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Loading ratings…</p>}
      {!loading && !error && (
        <>
          <div className="rating-summary panel">
            <div>
              <span className="muted">Average rating</span>
              <strong className="dashboard-value">{summary?.average_rating ? `${summary.average_rating}/5` : "—"}</strong>
            </div>
            <div>
              <span className="muted">Ratings</span>
              <strong>{summary?.rating_count ?? 0}</strong>
            </div>
            {summary?.flagged && (
              <p className="notice error">
                Quality flag: 3 different customers reported freshness within 30 days.
                This is a flag only; no listing or account action is applied.
              </p>
            )}
          </div>
          {ratings.length === 0 ? (
            <div className="empty-state">No completed-booking ratings yet.</div>
          ) : (
            <div className="listing-grid">
              {ratings.map((item) => (
                <article className="panel rating-card" key={item.id}>
                  <span className="tag">{item.rating}/5</span>
                  <h3>{item.listing_title ?? "Completed booking"}</h3>
                  {item.complaint_type && <p className="muted">Complaint: {item.complaint_type}</p>}
                  {item.comment && <p>{item.comment}</p>}
                  <p className="muted">{formatDateTime(item.created_at)}</p>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
