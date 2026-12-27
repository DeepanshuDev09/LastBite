import React, { useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { getSellerBookings, setBookingStatus } from "../../services/bookings.js";

export default function VerifyCode() {
  const { currentUser } = useApp();
  const [code, setCode] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);

  async function verify(event) {
    event.preventDefault();
    setResult("");
    setError("");
    setVerifying(true);
    try {
      const bookings = await getSellerBookings(currentUser.id);
      const booking = bookings.find((item) => item.pickup_code === code.trim() && item.status === "reserved");
      if (!booking) {
        setResult("No active reservation matches that pickup code.");
        return;
      }
      await setBookingStatus(booking.id, "completed");
      setResult("Pickup verified. Booking marked completed.");
      setCode("");
    } catch (verifyError) {
      setError(verifyError.message);
    } finally {
      setVerifying(false);
    }
  }

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Verify pickup</h1>
      <p className="intro">Enter the six-digit code shown in a customer's booking.</p>
      <form className="form-stack panel" onSubmit={verify}>
        <label>Pickup code<input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required /></label>
        <button className="button" type="submit" disabled={verifying}>{verifying ? "Verifying…" : "Verify and complete"}</button>
        {error && <p role="alert" className="notice error">{error}</p>}
        {result && <p role="status" className="notice">{result}</p>}
      </form>
    </section>
  );
}
