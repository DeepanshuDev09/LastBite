import { useEffect, useState } from "react";
import React from "react";
import { Link } from "react-router-dom";
import { getCurrentPrice, getDiscountPercent } from "../utils/pricing.js";
import { timeLeft } from "../utils/time.js";

const foodPhotos = [
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80",
];

export default function ListingCard({ listing, index = 0, listingPath = "/customer/listings" }) {
  const [, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <article className="listing-card">
      <Link className="card-link" to={`${listingPath}/${listing.id}`}>
        <div className="food-art">
          <img src={foodPhotos[index % foodPhotos.length]} alt={listing.title} loading="lazy" />
          <span className="discount-badge">{Math.round(getDiscountPercent(listing))}% off</span>
        </div>
        <div className="listing-body">
          <div className="tag-row">
            {(listing.allergens?.length ? listing.allergens : ["no listed allergens"]).map((allergen) => <span className="tag" key={allergen}>{allergen}</span>)}
            {listing.taste_available && <span className="tag">taste available</span>}
          </div>
          <h3>{listing.title}</h3>
          <div className="price-row">
            <span className="sale-price">₹{getCurrentPrice(listing)}</span>
            <span className="original-price">₹{listing.price}</span>
          </div>
          <div className="card-foot"><span>{listing.quantity} portions</span><span>{timeLeft(listing.pickup_deadline)}</span></div>
        </div>
      </Link>
    </article>
  );
}
