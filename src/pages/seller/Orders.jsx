import React, { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { getSellerBookings, setBookingStatus } from "../../services/bookings.js";

export default function Orders() {
  const { currentUser } = useApp();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  useEffect(() => {
    let active = true;
    getSellerBookings(currentUser.id)
      .then((items) => { if (active) setOrders(items); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currentUser.id]);

  async function updateStatus(bookingId, status) {
    setError("");
    setUpdatingId(bookingId);
    try {
      const updated = await setBookingStatus(bookingId, status);
      setOrders((current) => current.map((booking) => booking.id === updated.id ? updated : booking));
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setUpdatingId("");
    }
  }

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Reservations</h1>
      <p className="intro">Review customer holds and confirm or decline pickup. Expired or declined holds release their portion.</p>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Loading reservations…</p>}
      {!loading && !error && orders.length === 0 && <div className="empty-state">No reservations yet.</div>}
      {!loading && orders.length > 0 && (
        <div className="listing-grid">{orders.map((booking) => (
          <article className="panel" key={booking.id}>
            <span className="tag">{booking.status}</span>
            <h3>{booking.listing_title ?? "Food reservation"}</h3>
            <p className="muted">₹{booking.locked_price} · ₹{booking.token_amount} mock token · {booking.wants_taste ? "taste requested" : "no tasting"}</p>
            <p className="muted">Pickup code: {booking.pickup_code}</p>
            {booking.status === "reserved" && <div className="tag-row" style={{ marginTop: 12 }}>
              <button className="button" disabled={updatingId === booking.id} onClick={() => updateStatus(booking.id, "completed")}>Complete</button>
              <button className="button secondary" disabled={updatingId === booking.id} onClick={() => updateStatus(booking.id, "declined")}>Decline</button>
            </div>}
          </article>
        ))}</div>
      )}
    </section>
  );
}
