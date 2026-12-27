import React from "react";
import { useEffect, useState } from "react";
import ListingCard from "../../components/ListingCard.jsx";
import { getListings, visibleListings } from "../../services/listings.js";

export default function Browse({ guest = false }) {
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [, setNow] = useState(Date.now());

  useEffect(() => {
    let active = true;
    getListings()
      .then((items) => { if (active) setListings(visibleListings(items)); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const activeListings = visibleListings(listings);

  return (
    <section>
      <span className="eyebrow">Fresh finds from local kitchens</span>
      <h1>Good food, closer to home.</h1>
      <p className="intro">Browse fresh surplus meals and save more as pickup time approaches.</p>
      {guest && <p className="notice">You’re browsing as a guest. Sign in or create a customer account to reserve food.</p>}
      <div className="section-heading">
        <div><h2>Available now</h2><span className="muted">Freshly prepared, ready for pickup</span></div>
      </div>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Finding today's good food…</p>}
      {!loading && !error && activeListings.length === 0 && <div className="empty-state">No active listings right now. Check back soon.</div>}
      {!loading && !error && activeListings.length > 0 && (
        <div className="listing-grid">{activeListings.map((listing, index) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            index={index}
            listingPath={guest ? "/browse/listings" : "/customer/listings"}
          />
        ))}</div>
      )}
    </section>
  );
}
