import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import { getListingPhotoUrl, getSellerListings } from "../../services/listings.js";
import { formatDateTime } from "../../utils/time.js";

export default function Listings() {
  const { currentUser } = useApp();
  const location = useLocation();
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    if (currentUser.role !== "seller") {
      setListings([]);
      setLoading(false);
      return () => { active = false; };
    }

    getSellerListings(currentUser.id)
      .then((items) => { if (active) setListings(items); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currentUser.id, currentUser.role]);

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Your listings</h1>
      <p className="intro">Review the portions, pickup times, and food-safety details you have listed.</p>
      {location.state?.notice && <p role="status" className="notice">{location.state.notice}</p>}
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Loading your listings…</p>}
      {!loading && !error && listings.length === 0 && (
        <div className="empty-state">You have not created any listings yet.</div>
      )}
      {!loading && !error && listings.length > 0 && (
        <div className="listing-grid">{listings.map((listing) => (
          <article className="panel" key={listing.id}>
            {listing.photo_path && (
              <img
                className="seller-listing-photo"
                src={getListingPhotoUrl(listing.photo_path)}
                alt={listing.title}
                loading="lazy"
              />
            )}
            <div className="tag-row">
              <span className="tag">{new Date(listing.consume_by).getTime() > Date.now() ? "within consume-by" : "past consume-by"}</span>
              {listing.taste_available && <span className="tag">taste available</span>}
            </div>
            <h3>{listing.title}</h3>
            <p className="muted">₹{listing.price} · {listing.quantity} portions</p>
            {listing.listing_type === "surprise_bag" && (
              <>
                <span className="tag">Surprise bag · flat price</span>
                {listing.contents_summary && <p className="muted">{listing.contents_summary}</p>}
                {listing.original_value && <p className="muted">Original value: ₹{listing.original_value}</p>}
              </>
            )}
            {listing.quantity === 0
              ? <p className="stock-text">Sold out</p>
              : listing.quantity <= 3
                ? <p className="stock-text">{listing.quantity} left</p>
                : null}
            <p className="muted">Food type: {listing.food_type ?? "not specified"}</p>
            <p className="muted">Prepared {formatDateTime(listing.prepared_at)}</p>
            <p className="muted">Pickup by {formatDateTime(listing.pickup_deadline)}</p>
            <p className="muted">Consume by {formatDateTime(listing.consume_by)}</p>
            <div className="tag-row">
              {(listing.allergens?.length ? listing.allergens : ["no listed allergens"])
                .map((allergen) => <span className="tag" key={allergen}>{allergen}</span>)}
            </div>
          </article>
        ))}</div>
      )}
      <p><Link className="button" to="/seller/listings/new">Add another listing</Link></p>
    </section>
  );
}
