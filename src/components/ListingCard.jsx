import { useEffect, useState } from "react";
import React from "react";
import { Link } from "react-router-dom";
import { getCurrentPrice, getDiscountPercent } from "../utils/pricing.js";
import { timeLeft } from "../utils/time.js";

const icons = ["🍲", "🥘", "🍛", "🍞", "🍱"];

export default function ListingCard({ listing, index = 0 }) {
  const [, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <article className="listing-card">
      <Link className="card-link" to={`/listings/${listing.id}`}>
        <div className="food-art" aria-hidden="true">{icons[index % icons.length]}</div>
        <div className="listing-body">
          <div className="tag-row">
            {(listing.allergens?.length ? listing.allergens : ["no listed allergens"]).map((allergen) => <span className="tag" key={allergen}>{allergen}</span>)}
            {listing.taste_available && <span className="tag">taste available</span>}
          </div>
          <h3>{listing.title}</h3>
          <div className="price-row">
            <span className="sale-price">₹{getCurrentPrice(listing)}</span>
            <span className="original-price">₹{listing.price}</span>
            <span className="discount">{Math.round(getDiscountPercent(listing))}% off</span>
          </div>
          <div className="card-foot"><span>{listing.quantity} portions</span><span>{timeLeft(listing.pickup_deadline)}</span></div>
        </div>
      </Link>
    </article>
  );
}
