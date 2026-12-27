import React from "react";
import { Link, useParams } from "react-router-dom";
import PickupCode from "../../components/PickupCode.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { demoListings } from "../../data/demoData.js";
import { formatDateTime } from "../../utils/time.js";
import { getBalanceDue } from "../../services/payments.js";

export default function MyBooking() {
  const { bookingId } = useParams();
  const { currentUser, getBookings } = useApp();
  const bookings = getBookings().filter((booking) => booking.customer_id === currentUser.id);
  const booking = bookingId === "latest" ? bookings[0] : bookings.find((item) => item.id === bookingId);
  if (!booking) return <div className="empty-state"><h2>No booking yet</h2><p>Find a meal and reserve one portion to get your pickup code.</p><Link className="button" to="/">Browse food</Link></div>;
  const listing = demoListings.find((item) => item.id === booking.listing_id);

  return (
    <section>
      <span className="eyebrow">Your reservation</span>
      <h1>{booking.listing_title ?? listing?.title ?? "LastBite booking"}</h1>
      <p className="intro">Show this pickup code at the kitchen. Your ₹10 token counts toward the price; if you selected a taste, decide about the remaining balance afterward.</p>
      <div className="panel" style={{ maxWidth: 540 }}>
        <div className="info-line"><span>Status</span><strong className="tag">{booking.status}</strong></div>
        <div className="info-line"><span>Locked price</span><strong>₹{booking.locked_price}</strong></div>
        <div className="info-line"><span>Token / remaining at pickup</span><strong>₹{booking.token_amount} / ₹{getBalanceDue(booking.locked_price, booking.token_amount)}</strong></div>
        <div className="info-line"><span>Hold expires</span><strong>{formatDateTime(booking.expires_at)}</strong></div>
        {booking.wants_taste && <p className="notice">Taste first, then decide whether to complete your booking.</p>}
        {booking.status === "reserved" && <PickupCode code={booking.pickup_code} />}
        {booking.status !== "reserved" && <p className="notice">This reservation is no longer active.</p>}
      </div>
      <p><Link to="/">Continue browsing</Link></p>
    </section>
  );
}
