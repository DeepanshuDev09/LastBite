import React from "react";
import { useEffect, useState } from "react";
import ListingCard from "../../components/ListingCard.jsx";
import AvailableFoodMap from "../../components/AvailableFoodMap.jsx";
import { getListings, visibleListings } from "../../services/listings.js";
import { getAvailableSellerLocations } from "../../services/locations.js";
import { getCurrentPrice } from "../../utils/pricing.js";

function distanceInKm(from, to) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(from.latitude))
    * Math.cos(radians(to.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}

export default function Browse({ guest = false }) {
  const [listings, setListings] = useState([]);
  const [sellerLocations, setSellerLocations] = useState({});
  const [error, setError] = useState("");
  const [mapError, setMapError] = useState("");
  const [loading, setLoading] = useState(true);
  const [, setNow] = useState(Date.now());
  const [foodType, setFoodType] = useState("all");
  const [excludedAllergens, setExcludedAllergens] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [endingSoon, setEndingSoon] = useState(false);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [view, setView] = useState("map");

  useEffect(() => {
    let active = true;
    async function loadBrowseData() {
      try {
        const items = await getListings();
        if (!active) return;
        setListings(visibleListings(items));
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setLoading(false);
      }

      try {
        const sellerRows = await getAvailableSellerLocations();
        if (active) {
          const locations = {};
          sellerRows.forEach((seller) => {
            locations[seller.seller_id] = seller;
          });
          setSellerLocations(locations);
        }
      } catch (loadError) {
        if (active) setMapError(loadError.message);
      }
    }
    loadBrowseData();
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
  const enrichedListings = filteredListings.map((listing) => {
    const seller = sellerLocations[listing.seller_id];
    if (!seller) return listing;
    const distance = customerLocation
      ? distanceInKm(customerLocation, {
        latitude: seller.shop_latitude,
        longitude: seller.shop_longitude,
      })
      : null;
    return {
      ...listing,
      shop_name: seller.shop_name,
      shop_latitude: seller.shop_latitude,
      shop_longitude: seller.shop_longitude,
      distance_km: distance,
    };
  });
  const sortedListings = customerLocation
    ? [...enrichedListings].sort((first, second) => {
      if (first.distance_km == null) return second.distance_km == null ? 0 : 1;
      if (second.distance_km == null) return -1;
      return first.distance_km - second.distance_km;
    })
    : enrichedListings;

  function allowLocation() {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Location is not available in this browser. You can still browse the map and list.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCustomerLocation({ latitude: coords.latitude, longitude: coords.longitude });
        setLocationError("");
      },
      (geoError) => {
        setLocationError(geoError.code === 1
          ? "Location permission was denied. You can still browse the map and list."
          : `Could not get your location: ${geoError.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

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
      <div className="browse-map-controls">
        <div className="tag-row" role="group" aria-label="Browse view">
          <button className={view === "map" ? "button" : "button secondary"} type="button" onClick={() => setView("map")}>Map view</button>
          <button className={view === "list" ? "button" : "button secondary"} type="button" onClick={() => setView("list")}>List view</button>
        </div>
        <div className="tag-row">
          {!customerLocation
            ? <button className="button secondary" type="button" onClick={allowLocation}>Use my location to sort by distance</button>
            : <>
              <span className="notice">Sorted by distance from your location</span>
              <button className="button secondary" type="button" onClick={() => setCustomerLocation(null)}>Turn off distance sorting</button>
            </>}
        </div>
      </div>
      {locationError && <p role="alert" className="notice error">{locationError}</p>}
      {mapError && <p role="alert" className="notice error">Map locations are unavailable. The food list is still available. {mapError}</p>}
      <div className="section-heading">
        <div><h2>Available now</h2><span className="muted">Freshly prepared, ready for pickup</span></div>
      </div>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Finding today's good food…</p>}
      {!loading && !error && filteredListings.length === 0 && <div className="empty-state">{activeListings.length === 0 ? "No active listings right now. Check back soon." : "No listings match these filters."}</div>}
      {!loading && !error && filteredListings.length > 0 && view === "map" && !mapError && (
        <>
          {!sortedListings.some((listing) => listing.shop_latitude != null)
            && <p className="notice">No seller locations are mapped yet. Use list view to browse all available food.</p>}
          <AvailableFoodMap
            listings={sortedListings}
            customerLocation={customerLocation}
            listingPath={guest ? "/browse/listings" : "/customer/listings"}
          />
        </>
      )}
      {!loading && !error && filteredListings.length > 0 && (view === "list" || mapError) && (
        <div className="listing-grid">{sortedListings.map((listing, index) => (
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
