import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PickupCode from "../../components/PickupCode.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { getMyBookings } from "../../services/bookings.js";
import { formatDateTime } from "../../utils/time.js";
import { getBalanceDue } from "../../services/payments.js";
import { getMyBookingRating, submitBookingRating } from "../../services/bookings.js";

export default function MyBooking() {
  const { bookingId } = useParams();
  const { currentUser } = useApp();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(0);
  const [complaintType, setComplaintType] = useState("");
  const [comment, setComment] = useState("");
  const [existingRating, setExistingRating] = useState(null);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingError, setRatingError] = useState("");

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

  useEffect(() => {
    if (!bookings.length) return;
    const selected = bookingId === "latest" ? bookings[0] : bookings.find((item) => item.id === bookingId);
    if (selected?.status !== "completed") {
      setExistingRating(null);
      return;
    }
    let active = true;
    getMyBookingRating(selected.id)
      .then((item) => { if (active) setExistingRating(item); })
      .catch((loadError) => { if (active) setRatingError(loadError.message); });
    return () => { active = false; };
  }, [bookingId, bookings]);

  async function saveRating(event) {
    event.preventDefault();
    if (!booking || rating < 1 || rating > 5) return;
    setRatingBusy(true);
    setRatingError("");
    try {
      const saved = await submitBookingRating(
        booking.id,
        rating,
        complaintType || null,
        comment,
      );
      setExistingRating(saved);
      setComment("");
    } catch (saveError) {
      setRatingError(saveError.message);
    } finally {
      setRatingBusy(false);
    }
  }

  if (loading) return <p className="notice">Loading your booking…</p>;
  if (error) return <p role="alert" className="notice error">{error}</p>;
  const booking = bookingId === "latest" ? bookings[0] : bookings.find((item) => item.id === bookingId);
  if (!booking) return <div className="empty-state"><h2>No booking found</h2><p>Find a meal and reserve one portion to get your pickup code.</p><Link className="button" to="/customer/browse">Browse food</Link></div>;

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
        {booking.status === "completed" && (existingRating ? (
          <div className="rating-section">
            <h3>Your rating</h3>
            <p><strong>{existingRating.rating}/5</strong></p>
            {existingRating.complaint_type && <p className="muted">Complaint: {existingRating.complaint_type}</p>}
            {existingRating.comment && <p>{existingRating.comment}</p>}
          </div>
        ) : (
          <form className="rating-section form-stack" onSubmit={saveRating}>
            <h3>Rate this completed booking</h3>
            <fieldset className="rating-stars">
              <legend>Rating (required)</legend>
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value}>
                  <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} required />
                  {value}
                </label>
              ))}
            </fieldset>
            <label>Complaint type (optional)
              <select value={complaintType} onChange={(event) => setComplaintType(event.target.value)}>
                <option value="">No complaint</option>
                <option value="freshness">Freshness</option>
                <option value="quantity">Quantity</option>
                <option value="taste">Taste</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>Comment (optional)
              <textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} rows={4} />
            </label>
            {ratingError && <p role="alert" className="notice error">{ratingError}</p>}
            <button className="button" type="submit" disabled={ratingBusy || rating === 0}>{ratingBusy ? "Saving…" : "Submit rating"}</button>
          </form>
        ))}
      </div>
      <p><Link to="/customer/browse">Continue browsing</Link></p>
    </section>
  );
}
