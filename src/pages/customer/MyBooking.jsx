import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PickupCode from "../../components/PickupCode.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { getMyBookings } from "../../services/bookings.js";
import { formatDateTime } from "../../utils/time.js";
import { getBalanceDue } from "../../services/payments.js";

export default function MyBooking() {
  const { bookingId } = useParams();
  const { currentUser } = useApp();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getMyBookings(currentUser.id)
      .then((items) => { if (active) setBookings(items); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bookingId, currentUser.id]);

  if (loading) return <p className="notice">Loading your booking…</p>;
  if (error) return <p role="alert" className="notice error">{error}</p>;
  const booking = bookingId === "latest" ? bookings[0] : bookings.find((item) => item.id === bookingId);
  if (!booking) return <div className="empty-state"><h2>No booking found</h2><p>Find a meal and reserve one portion to get your pickup code.</p><Link className="button" to="/customer">Browse food</Link></div>;

  return (
    <section>
      <span className="eyebrow">Your reservation</span>
      <h1>{booking.listing_title ?? "LastBite booking"}</h1>
      <p className="intro">Show this pickup code at the kitchen. The ₹10 token counts toward the price; any remaining balance is due at pickup.</p>
      <div className="panel booking-panel">
        <div className="info-line"><span>Status</span><strong className="tag">{booking.status}</strong></div>
        <div className="info-line"><span>Locked price</span><strong>₹{booking.locked_price}</strong></div>
        {booking.token_refunded
          ? <div className="info-line"><span>Mock token refund / balance due</span><strong>₹{booking.token_amount} / ₹0</strong></div>
          : <div className="info-line"><span>Mock token / remaining at pickup</span><strong>₹{booking.token_amount} / ₹{getBalanceDue(booking.locked_price, booking.token_amount)}</strong></div>}
        <div className="info-line"><span>Hold expires</span><strong>{formatDateTime(booking.expires_at)}</strong></div>
        <p className="notice">Mock payment only: no money was charged.</p>
        {booking.wants_taste && <p className="notice">Taste first, then decide whether to complete your booking.</p>}
        {booking.status === "reserved" && <PickupCode code={booking.pickup_code} />}
        {booking.status === "expired" && <p className="notice error">This hold expired. The ₹10 mock token is forfeited for a no-show; no real payment was processed.</p>}
        {booking.token_refunded && <p className="notice">Your ₹{booking.token_amount} mock token was refunded after the taste decision.</p>}
        {booking.decline_reason && <p className="muted">Decline reason: {booking.decline_reason}</p>}
        {booking.status !== "reserved" && booking.status !== "expired" && <p className="notice">This reservation is no longer active.</p>}
      </div>
      <p><Link to="/customer">Continue browsing</Link></p>
    </section>
  );
}
