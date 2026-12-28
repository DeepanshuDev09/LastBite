import { useEffect, useState } from "react";
import React from "react";
import { Link } from "react-router-dom";
import { getCurrentPrice, getDiscountPercent, getMinutesUntilNextPriceChange } from "../utils/pricing.js";
import { timeLeft } from "../utils/time.js";
import { getListingPhotoUrl } from "../services/listings.js";

const foodPhotos = [
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80",
];

export default function ListingCard({ listing, index = 0, listingPath = "/customer/listings" }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const fallbackPhoto = foodPhotos[index % foodPhotos.length];
  const listingPhoto = getListingPhotoUrl(listing.photo_path) ?? fallbackPhoto;
  const minutesUntilPriceDrop = getMinutesUntilNextPriceChange(listing, now);
  const stockLabel = listing.quantity === 0
    ? "Sold out"
    : listing.quantity <= 3
      ? `${listing.quantity} left`
      : null;
  const isSurpriseBag = listing.listing_type === "surprise_bag";
  return (
    <article className="listing-card">
      <Link className="card-link" to={`${listingPath}/${listing.id}`}>
        <div className="food-art">
          <img
            src={listingPhoto}
            alt={listing.title}
            loading="lazy"
            onError={(event) => { event.currentTarget.src = fallbackPhoto; }}
          />
          {isSurpriseBag
            ? <span className="discount-badge">Surprise bag</span>
            : <span className="discount-badge">{Math.round(getDiscountPercent(listing, now))}% off</span>}
          {stockLabel && <span className="stock-badge">{stockLabel}</span>}
        </div>
        <div className="listing-body">
          <div className="tag-row">
            {(listing.allergens?.length ? listing.allergens : ["no listed allergens"]).map((allergen) => <span className="tag" key={allergen}>{allergen}</span>)}
            {listing.listing_type !== "surprise_bag" && listing.taste_available && <span className="tag">taste available</span>}
          </div>
          <h3>{listing.title}</h3>
          <div className="tag-row"><span className="tag">{listing.food_type ?? "not specified"}</span></div>
          {isSurpriseBag && listing.contents_summary && <p className="bag-summary">{listing.contents_summary}</p>}
          <div className="price-row">
            <span className="sale-price">₹{getCurrentPrice(listing, now)}</span>
            {!isSurpriseBag && <span className="original-price">₹{listing.price}</span>}
          </div>
          {isSurpriseBag && listing.original_value && (
            <p className="bag-value">Worth up to ₹{listing.original_value}</p>
          )}
          {!isSurpriseBag && minutesUntilPriceDrop !== null && (
            <p className="price-drop">Price drops in {minutesUntilPriceDrop} min</p>
          )}
          <div className="card-foot"><span>{listing.quantity > 3 ? `${listing.quantity} portions` : ""}</span><span>{timeLeft(listing.pickup_deadline)}</span></div>
        </div>
      </Link>
      {listing.shop_name && (
        <div className="listing-location">
          <span>{listing.shop_name}{listing.distance_km != null ? ` · ${listing.distance_km.toFixed(1)} km away` : ""}</span>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${listing.shop_latitude},${listing.shop_longitude}`}
            target="_blank"
            rel="noreferrer"
          >
            Directions
          </a>
        </div>
      )}
    </article>
  );
}
