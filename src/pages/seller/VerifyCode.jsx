import React, { useState } from "react";
import { getBalanceDue } from "../../services/payments.js";
import { declineTasteBooking, verifyPickupCode } from "../../services/bookings.js";

export default function VerifyCode() {
  const [code, setCode] = useState("");
  const [booking, setBooking] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [declineReason, setDeclineReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function lookUp(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBooking(null);
    setBusy(true);
    try {
      const match = await verifyPickupCode(code.trim());
      setBooking(match);
      setMessage("Active reservation found. Confirm pickup to complete it.");
    } catch (lookupError) {
      setError(lookupError.message);
    } finally {
      setBusy(false);
    }
  }

  async function completePickup() {
    if (!booking) return;
    setError("");
    setBusy(true);
    try {
      const completed = await verifyPickupCode(booking.pickup_code, true);
      setBooking(completed);
      setMessage(booking.wants_taste
        ? `Taste marked liked. Collect ₹${getBalanceDue(booking.locked_price, booking.token_amount)} balance at pickup.`
        : "Pickup verified. Booking marked completed.");
    } catch (completionError) {
      setBooking(null);
      setError(completionError.message);
    } finally {
      setBusy(false);
    }
  }

  async function declineTaste() {
    if (!booking || !declineReason.trim()) return;
    setError("");
    setBusy(true);
    try {
      const declined = await declineTasteBooking(booking.pickup_code, declineReason.trim());
      setBooking(declined);
      setMessage("Declined. The ₹10 mock token was refunded.");
      setDeclineReason("");
    } catch (declineError) {
      setBooking(null);
      setError(declineError.message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setCode("");
    setBooking(null);
    setMessage("");
    setError("");
    setDeclineReason("");
  }

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Verify pickup</h1>
      <p className="intro">Enter a customer's six-digit pickup code to review the reservation and remaining balance.</p>
      <form className="form-stack panel" onSubmit={lookUp}>
        <label>Pickup code
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength="6"
            required
            disabled={Boolean(booking) || busy}
          />
        </label>
        {!booking && <button className="button" type="submit" disabled={busy}>{busy ? "Checking…" : "Find reservation"}</button>}
        {error && <p role="alert" className="notice error">{error}</p>}
        {message && <p role="status" className="notice">{message}</p>}
        {booking && (
          <div className="booking-panel">
            <h2>{booking.listing_title ?? "Food reservation"}</h2>
            <div className="info-line"><span>Pickup code</span><strong>{booking.pickup_code}</strong></div>
            <div className="info-line"><span>Status</span><strong>{booking.status}</strong></div>
            <div className="info-line"><span>Locked price</span><strong>₹{booking.locked_price}</strong></div>
            <div className="info-line"><span>Mock token</span><strong>₹{booking.token_amount}</strong></div>
            <div className="info-line">
              <span>{booking.token_refunded ? "Balance due" : "Balance at pickup"}</span>
              <strong>₹{booking.token_refunded ? 0 : getBalanceDue(booking.locked_price, booking.token_amount)}</strong>
            </div>
            {booking.status === "reserved" && (booking.wants_taste ? <>
              <label>Reason if declined
                <textarea value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} maxLength={500} rows={3} disabled={busy} />
              </label>
              <div className="tag-row">
                <button className="button" type="button" onClick={completePickup} disabled={busy}>
                  {busy ? "Saving…" : `Liked: collect balance ₹${getBalanceDue(booking.locked_price, booking.token_amount)}`}
                </button>
                <button className="button secondary" type="button" onClick={declineTaste} disabled={busy || !declineReason.trim()}>
                  Declined
                </button>
              </div>
            </> : <button className="button" type="button" onClick={completePickup} disabled={busy}>
              {busy ? "Completing…" : "Mark pickup completed"}
            </button>)}
            {booking.status === "declined" && <>
              {booking.token_refunded && <p className="notice">₹{booking.token_amount} mock token refunded.</p>}
              {booking.decline_reason && <p className="muted">Decline reason: {booking.decline_reason}</p>}
            </>}
            <button className="button secondary" type="button" onClick={reset} disabled={busy}>Check another code</button>
          </div>
        )}
      </form>
    </section>
  );
}
