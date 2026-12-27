import React from "react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PriceTimer from "../../components/PriceTimer.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { getListing } from "../../services/listings.js";
import { createBooking } from "../../services/bookings.js";
import { getCurrentPrice, getDiscountPercent } from "../../utils/pricing.js";
import { formatDateTime, indiaDay } from "../../utils/time.js";

export default function ListingDetail() {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { currentUser, getBookings, saveBooking } = useApp();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wantsTaste, setWantsTaste] = useState(false);
  const [, setNow] = useState(Date.now());

  useEffect(() => {
    let active = true;
    getListing(listingId)
      .then((item) => { if (active) setListing(item); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [listingId]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  if (loading) return <p className="notice">Loading food details…</p>;
  if (error) return <p role="alert" className="notice error">{error}</p>;
  if (!listing || new Date(listing.consume_by).getTime() <= Date.now() || new Date(listing.pickup_deadline).getTime() <= Date.now()) {
    return <div className="empty-state"><h2>Listing unavailable</h2><Link to="/customer">Browse available food</Link></div>;
  }

  const activeReservations = getBookings().filter((booking) =>
    booking.listing_id === listing.id && booking.status === "reserved",
  ).length;
  const remaining = Math.max(0, listing.quantity - activeReservations);
  const tasteCountToday = getBookings().filter((booking) =>
    booking.customer_id === currentUser.id && booking.wants_taste && indiaDay(new Date(booking.created_at)) === indiaDay(),
  ).length;
  const tasteLimitReached = wantsTaste && tasteCountToday >= 2;
  const notCustomer = currentUser.role !== "customer";

  async function reserve() {
    try {
      const booking = createBooking({ listing, customer: currentUser, wantsTaste, existingBookings: getBookings() });
      saveBooking(booking);
      navigate(`/customer/bookings/${booking.id}`);
    } catch (bookingError) {
      setError(bookingError.message);
    }
  }

  return (
    <>
      <p><Link className="muted" to="/customer">← Back to food</Link></p>
      <div className="detail-layout">
        <section>
          <div className="food-art detail-art">
            <img
              src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=85"
              alt={listing.title}
            />
          </div>
          <span className="eyebrow">Neighbourhood kitchen</span>
          <h1>{listing.title}</h1>
          <p className="intro">Reserve one fresh portion with a ₹10 token. Taste it at pickup, then decide whether to pay the remaining balance.</p>
          <div className="tag-row">{(listing.allergens?.length ? listing.allergens : ["no listed allergens"]).map((allergen) => <span className="tag" key={allergen}>{allergen}</span>)}</div>
        </section>
        <aside className="panel">
          <div className="price-row"><span className="sale-price">₹{getCurrentPrice(listing)}</span><span className="original-price">₹{listing.price}</span></div>
          <p className="muted">{Math.round(getDiscountPercent(listing))}% off · price falls until pickup</p>
          <div className="info-line"><span>Pickup by</span><strong><PriceTimer deadline={listing.pickup_deadline} /></strong></div>
          <div className="info-line"><span>Pickup deadline</span><strong>{formatDateTime(listing.pickup_deadline)}</strong></div>
          <div className="info-line"><span>Consume by</span><strong>{formatDateTime(listing.consume_by)}</strong></div>
          <div className="info-line"><span>Available</span><strong>{remaining} portions</strong></div>
          <div className="info-line"><span>Booking token (part of price)</span><strong>₹10</strong></div>
          <label className="form-stack" style={{ margin: "16px 0" }}>
            <span><input type="checkbox" checked={wantsTaste} onChange={(event) => setWantsTaste(event.target.checked)} disabled={!listing.taste_available} /> Taste before paying</span>
          </label>
          {notCustomer && <p className="notice">Log in with a customer account to reserve food.</p>}
          {tasteLimitReached && <p className="notice error">Daily taste booking limit reached (2 per customer, India time).</p>}
          {error && <p role="alert" className="notice error">{error}</p>}
          <button className="button" type="button" onClick={reserve} disabled={notCustomer || remaining < 1 || tasteLimitReached}>Reserve 1 portion · ₹{getCurrentPrice(listing)}</button>
          <p className="muted">Held for up to 20 minutes, never beyond pickup deadline.</p>
        </aside>
      </div>
    </>
  );
}
