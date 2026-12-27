import React from "react";
import { useEffect, useState } from "react";
import ListingCard from "../../components/ListingCard.jsx";
import { getListings, visibleListings } from "../../services/listings.js";
import { isSupabaseConfigured } from "../../services/supabase.js";

export default function Browse() {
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
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Good food. Better prices. Less waste.</span>
          <h1>Your next favourite meal<br />is waiting nearby.</h1>
          <p className="intro">Discover fresh surplus food from neighbourhood kitchens. Reserve with a ₹10 token, try a taste, then decide about the remaining balance.</p>
        </div>
        <aside className="hero-aside"><strong>More savings as pickup nears</strong>Every listing starts at 30% off. The discount grows to 50% by the pickup deadline.</aside>
      </section>
      <div className="section-heading">
        <div><h2>Available near you</h2><span className="muted">Freshly prepared, ready for pickup</span></div>
        {!isSupabaseConfigured && <span className="tag">Demo listings</span>}
      </div>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Finding today's good food…</p>}
      {!loading && !error && activeListings.length === 0 && <div className="empty-state">No active listings right now. Check back soon.</div>}
      {!loading && !error && activeListings.length > 0 && (
        <div className="listing-grid">{activeListings.map((listing, index) => <ListingCard key={listing.id} listing={listing} index={index} />)}</div>
      )}
    </>
  );
}
