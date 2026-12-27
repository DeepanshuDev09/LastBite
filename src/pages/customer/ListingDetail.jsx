import React from "react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PriceTimer from "../../components/PriceTimer.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { getListing } from "../../services/listings.js";
import { reserveListing } from "../../services/bookings.js";
import { getCurrentPrice, getDiscountPercent } from "../../utils/pricing.js";
import { formatDateTime } from "../../utils/time.js";

export default function ListingDetail({ guest = false }) {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useApp();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wantsTaste, setWantsTaste] = useState(false);
  const [reserving, setReserving] = useState(false);
  const reservationInFlight = useRef(false);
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
    return <div className="empty-state"><h2>Listing unavailable</h2><Link to={guest ? "/browse" : "/customer"}>Browse available food</Link></div>;
  }

  const notCustomer = guest || currentUser?.role !== "customer";

  async function reserve() {
    if (reservationInFlight.current) return;
    reservationInFlight.current = true;
    setError("");
    setReserving(true);
    try {
      const booking = await reserveListing(listing.id, wantsTaste);
      navigate(`/customer/bookings/${booking.id}`);
    } catch (bookingError) {
      setError(bookingError.message);
    } finally {
      reservationInFlight.current = false;
      setReserving(false);
    }
  }

  return (
    <>
      <p><Link className="muted" to={guest ? "/browse" : "/customer"}>← Back to food</Link></p>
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
          <p className="intro">{guest
            ? "Browse the food, allergens, and live price without an account. Sign in as a customer to reserve."
            : "Reserve one fresh portion with a ₹10 mock token. Taste it at pickup, then decide whether to pay the remaining balance."}</p>
        </section>
        <aside className="panel">
          <div className="price-row"><span className="sale-price">₹{getCurrentPrice(listing)}</span><span className="original-price">₹{listing.price}</span></div>
          <p className="muted">{Math.round(getDiscountPercent(listing))}% off · price falls until pickup</p>
          <div className="info-line"><span>Pickup by</span><strong><PriceTimer deadline={listing.pickup_deadline} /></strong></div>
          <div className="info-line"><span>Pickup deadline</span><strong>{formatDateTime(listing.pickup_deadline)}</strong></div>
          <div className="info-line"><span>Consume by</span><strong>{formatDateTime(listing.consume_by)}</strong></div>
          <div className="info-line"><span>Available</span><strong>{listing.quantity} portions</strong></div>
          <div className="info-line"><span>Mock token (part of price)</span><strong>₹10</strong></div>
          <div className="allergen-list">
            <strong>Allergens</strong>
            <div className="tag-row">
              {(listing.allergens?.length ? listing.allergens : ["no listed allergens"])
                .map((allergen) => <span className="tag" key={allergen}>{allergen}</span>)}
            </div>
          </div>
          {!guest && <>
            <label className="form-stack" style={{ margin: "16px 0" }}>
              <span><input type="checkbox" checked={wantsTaste} onChange={(event) => setWantsTaste(event.target.checked)} disabled={!listing.taste_available} /> Taste before paying</span>
            </label>
            {notCustomer && <p className="notice">Log in with a customer account to reserve food.</p>}
            <p className="notice">Mock payment only: no money is charged. The ₹10 token is part of the price; a no-show forfeits it in the demo.</p>
            {error && <p role="alert" className="notice error">{error}</p>}
            <button className="button" type="button" onClick={reserve} disabled={notCustomer || listing.quantity < 1 || reserving}>
              {reserving ? "Reserving…" : "Reserve 1 portion · ₹10 mock token"}
            </button>
            <p className="muted">Held for up to 20 minutes, never beyond pickup deadline.</p>
          </>}
          {guest && <div className="hero-actions">
            <Link className="button" to="/login">Log in to reserve</Link>
            <Link className="button secondary" to="/signup?role=customer">Register as customer</Link>
          </div>}
        </aside>
      </div>
    </>
  );
}
