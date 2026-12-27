import React from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import { demoListings } from "../../data/demoData.js";

export default function Orders() {
  const { currentUser, getBookings, updateBooking } = useApp();
  const orders = getBookings().filter((booking) =>
    booking.listing_seller_id === currentUser.id
      || demoListings.some((listing) => listing.id === booking.listing_id && listing.seller_id === currentUser.id),
  );
  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Reservations</h1>
      <p className="intro">Review customer holds and confirm or decline pickup. Expired holds release their portion.</p>
      {currentUser.role !== "seller" && <p className="notice">Switch to Maya's Kitchen in the demo user menu to see seller orders.</p>}
      {orders.length === 0 ? <div className="empty-state">No demo reservations yet.</div> : (
        <div className="listing-grid">{orders.map((booking) => {
          const listing = demoListings.find((item) => item.id === booking.listing_id);
          return <article className="panel" key={booking.id}>
            <span className="tag">{booking.status}</span>
            <h3>{booking.listing_title ?? listing?.title ?? "Food reservation"}</h3>
            <p className="muted">₹{booking.locked_price} · token ₹{booking.token_amount} · {booking.wants_taste ? "taste requested" : "no tasting"}</p>
            <p className="muted">Pickup code: {booking.pickup_code}</p>
            <Link to={`/bookings/${booking.id}`}>Booking details</Link>
            {booking.status === "reserved" && <div className="tag-row" style={{ marginTop: 12 }}>
              <button className="button" onClick={() => updateBooking(booking.id, "completed")}>Complete</button>
              <button className="button secondary" onClick={() => updateBooking(booking.id, "declined")}>Decline</button>
            </div>}
          </article>;
        })}</div>
      )}
    </section>
  );
}
