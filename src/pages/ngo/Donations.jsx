import React from "react";
import { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import { getListings } from "../../services/listings.js";
import { formatDateTime } from "../../utils/time.js";

export default function Donations() {
  const { currentUser, getBookings } = useApp();
  const [eligible, setEligible] = useState([]);
  const [error, setError] = useState("");
  const [collected, setCollected] = useState(() => new Set(JSON.parse(localStorage.getItem("lastbite-demo-donations") ?? "[]")));
  useEffect(() => {
    let active = true;
    getListings()
      .then((items) => {
        const now = Date.now();
        const completed = getBookings().filter((booking) => booking.status === "completed");
        if (active) setEligible(items
          .filter((item) => new Date(item.pickup_deadline).getTime() <= now && new Date(item.consume_by).getTime() > now)
          .map((item) => ({
            ...item,
            remaining: Math.max(0, item.quantity - completed.filter((booking) => booking.listing_id === item.id).length),
          }))
          .filter((item) => item.remaining > 0));
      })
      .catch((loadError) => { if (active) setError(loadError.message); });
    return () => { active = false; };
  }, [getBookings]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      getListings()
        .then((items) => {
          const now = Date.now();
          const completed = getBookings().filter((booking) => booking.status === "completed");
          setEligible(items
            .filter((item) => new Date(item.pickup_deadline).getTime() <= now && new Date(item.consume_by).getTime() > now)
            .map((item) => ({
              ...item,
              remaining: Math.max(0, item.quantity - completed.filter((booking) => booking.listing_id === item.id).length),
            }))
            .filter((item) => item.remaining > 0));
        })
        .catch((loadError) => setError(loadError.message));
    }, 30000);
    return () => window.clearInterval(timer);
  }, [getBookings]);
  function markCollected(listing) {
    if (currentUser.role !== "ngo" || new Date(listing.consume_by).getTime() <= Date.now()) return;
    const next = new Set(collected).add(listing.id);
    localStorage.setItem("lastbite-demo-donations", JSON.stringify([...next]));
    setCollected(next);
  }
  return (
    <section>
      <span className="eyebrow">Community partners</span>
      <h1>Food for sharing</h1>
      <p className="intro">Unsold portions become available for NGO collection after pickup closes. Food past its consume-by time is always excluded.</p>
      {currentUser.role !== "ngo" && <p className="notice">Switch to ShareShelf NGO in the demo user menu to view the NGO workspace.</p>}
      {error && <p role="alert" className="notice error">{error}</p>}
      {eligible.filter((item) => !collected.has(item.id)).length === 0 ? <div className="empty-state">No safe-to-donate portions are available right now.</div> : (
        <div className="listing-grid">{eligible.filter((item) => !collected.has(item.id)).map((listing) => <article className="panel" key={listing.id}>
          <span className="tag">safe to collect</span><h3>{listing.title}</h3>
          <p>{listing.remaining} portions · consume by {formatDateTime(listing.consume_by)}</p>
          <button className="button" disabled={currentUser.role !== "ngo"} onClick={() => markCollected(listing)}>Mark collected (demo)</button>
        </article>)}</div>
      )}
    </section>
  );
}
