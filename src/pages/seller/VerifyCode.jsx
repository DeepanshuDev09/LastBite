import React from "react";
import { useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { demoListings } from "../../data/demoData.js";

export default function VerifyCode() {
  const { currentUser, getBookings, updateBooking } = useApp();
  const [code, setCode] = useState("");
  const [result, setResult] = useState("");
  function verify(event) {
    event.preventDefault();
    const booking = getBookings().find((item) => item.pickup_code === code.trim() && item.status === "reserved");
    if (currentUser.role !== "seller") return setResult("Switch to the seller demo user to verify a pickup.");
    if (!booking || (booking.listing_seller_id !== currentUser.id && !demoListings.some((listing) => listing.id === booking.listing_id && listing.seller_id === currentUser.id))) {
      return setResult("No active reservation matches that pickup code.");
    }
    updateBooking(booking.id, "completed");
    setResult("Pickup verified. Booking marked completed.");
    setCode("");
  }
  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Verify pickup</h1>
      <p className="intro">Enter the six-digit code shown in a customer's booking.</p>
      <form className="form-stack panel" onSubmit={verify}>
        <label>Pickup code<input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required /></label>
        <button className="button" type="submit">Verify and complete</button>
        {result && <p role="status" className="notice">{result}</p>}
      </form>
    </section>
  );
}
