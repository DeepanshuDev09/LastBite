import React from "react";
import { useEffect, useState } from "react";
import ListingCard from "../../components/ListingCard.jsx";
import { getListings, visibleListings } from "../../services/listings.js";
import { getCurrentPrice } from "../../utils/pricing.js";

export default function Browse({ guest = false }) {
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [, setNow] = useState(Date.now());
  const [foodType, setFoodType] = useState("all");
  const [excludedAllergens, setExcludedAllergens] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [endingSoon, setEndingSoon] = useState(false);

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
  const excludedAllergenTerms = excludedAllergens
    .split(",")
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);
  const filteredListings = activeListings.filter((listing) => {
    if (foodType !== "all" && (listing.food_type ?? "not specified") !== foodType) return false;
    if (endingSoon) {
      const minutesLeft = (new Date(listing.pickup_deadline).getTime() - Date.now()) / (60 * 1000);
      if (minutesLeft < 0 || minutesLeft > 60) return false;
    }
    if (maxPrice !== "" && getCurrentPrice(listing) > Number(maxPrice)) return false;
    if (excludedAllergenTerms.length > 0) {
      const declaredAllergens = (listing.allergens ?? []).map((allergen) => allergen.trim().toLowerCase());
      const containsExcludedAllergen = excludedAllergenTerms.some((chosen) =>
        declaredAllergens.some((declared) =>
          declared.includes(chosen) || chosen.includes(declared),
        ),
      );
      if (containsExcludedAllergen) return false;
    }
    return true;
  });

  function clearFilters() {
    setFoodType("all");
    setExcludedAllergens("");
    setMaxPrice("");
    setEndingSoon(false);
  }

  return (
    <section>
      <span className="eyebrow">Fresh finds from local kitchens</span>
      <h1>Good food, closer to home.</h1>
      <p className="intro">Browse fresh surplus meals and save more as pickup time approaches.</p>
      {guest && <p className="notice">You’re browsing as a guest. Sign in or create a customer account to reserve food.</p>}
      <div className="browse-filters panel" aria-label="Browse filters">
        <label>Food type
          <select value={foodType} onChange={(event) => setFoodType(event.target.value)}>
            <option value="all">All types</option>
            <option value="veg">Veg</option>
            <option value="non-veg">Non-veg</option>
            <option value="egg">Egg</option>
            <option value="not specified">Not specified</option>
          </select>
        </label>
        <label>Exclude allergens
          <input
            value={excludedAllergens}
            onChange={(event) => setExcludedAllergens(event.target.value)}
            placeholder="dairy, peanuts"
          />
        </label>
        <label>Maximum current price (₹)
          <input
            type="number"
            min="0"
            step="1"
            value={maxPrice}
            onChange={(event) => setMaxPrice(event.target.value)}
            placeholder="Any"
          />
        </label>
        <label className="filter-checkbox">
          <input type="checkbox" checked={endingSoon} onChange={(event) => setEndingSoon(event.target.checked)} />
          <span>Ending soon (within 60 minutes)</span>
        </label>
        <button className="button secondary" type="button" onClick={clearFilters}>Clear filters</button>
      </div>
      <p className="muted allergen-disclaimer">Allergen information is seller-declared and should not replace advice for severe allergies.</p>
      <div className="section-heading">
        <div><h2>Available now</h2><span className="muted">Freshly prepared, ready for pickup</span></div>
      </div>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Finding today's good food…</p>}
      {!loading && !error && filteredListings.length === 0 && <div className="empty-state">{activeListings.length === 0 ? "No active listings right now. Check back soon." : "No listings match these filters."}</div>}
      {!loading && !error && filteredListings.length > 0 && (
        <div className="listing-grid">{filteredListings.map((listing, index) => (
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
