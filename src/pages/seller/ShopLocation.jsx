import React, { useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import ShopLocationMap from "../../components/ShopLocationMap.jsx";
import { setSellerShopLocation } from "../../services/locations.js";

export default function ShopLocation() {
  const { currentUser } = useApp();
  const [location, setLocation] = useState(() => (
    currentUser.shop_latitude == null || currentUser.shop_longitude == null
      ? null
      : { latitude: currentUser.shop_latitude, longitude: currentUser.shop_longitude }
  ));
  const [hasSavedLocation, setHasSavedLocation] = useState(
    currentUser.shop_latitude != null && currentUser.shop_longitude != null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function saveLocation() {
    if (!location) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await setSellerShopLocation(location.latitude, location.longitude);
      setLocation({ latitude: saved.shop_latitude, longitude: saved.shop_longitude });
      setHasSavedLocation(true);
      setMessage("Shop location saved. Customers can see it while you have available food.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function clearLocation() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await setSellerShopLocation(null, null);
      setLocation(null);
      setHasSavedLocation(false);
      setMessage("Shop location removed from the customer map.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Shop location</h1>
      <p className="intro">Click the map to pin your shop. Customers can see this location only while you have food available.</p>
      <div className="panel shop-location-panel">
        <ShopLocationMap location={location} onSelect={(nextLocation) => {
          setLocation(nextLocation);
          setMessage("");
          setError("");
        }} />
        {location
          ? <p className="muted">Selected: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</p>
          : <p className="muted">No shop location selected. Click the map to set one.</p>}
        {error && <p role="alert" className="notice error">{error}</p>}
        {message && <p role="status" className="notice">{message}</p>}
        <div className="tag-row">
          <button className="button" type="button" onClick={saveLocation} disabled={busy || !location}>
            {busy ? "Saving…" : "Save shop location"}
          </button>
          <button className="button secondary" type="button" onClick={clearLocation} disabled={busy || !hasSavedLocation}>
            Remove location
          </button>
        </div>
      </div>
    </section>
  );
}
