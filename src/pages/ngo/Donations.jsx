import React, { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext.jsx";
import {
  claimDonation,
  getDonationCandidates,
  getMyDonations,
  markDonationCollected,
} from "../../services/donations.js";
import { formatDateTime } from "../../utils/time.js";

export default function Donations() {
  const { currentUser } = useApp();
  const [eligible, setEligible] = useState([]);
  const [donations, setDonations] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [listings, claims] = await Promise.all([
          getDonationCandidates(),
          getMyDonations(currentUser.id),
        ]);
        if (active) {
          setEligible(listings);
          setDonations(claims);
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [currentUser.id]);

  async function claim(listing) {
    setError("");
    setWorkingId(listing.id);
    try {
      const donation = await claimDonation(listing.id);
      setEligible((items) => items.filter((item) => item.id !== listing.id));
      setDonations((items) => [donation, ...items]);
    } catch (claimError) {
      setError(claimError.message);
    } finally {
      setWorkingId("");
    }
  }

  async function collect(donation) {
    setError("");
    setWorkingId(donation.id);
    try {
      const updated = await markDonationCollected(donation.id);
      setDonations((items) => items.map((item) => item.id === updated.id ? updated : item));
    } catch (collectError) {
      setError(collectError.message);
    } finally {
      setWorkingId("");
    }
  }

  return (
    <section>
      <span className="eyebrow">Community partners</span>
      <h1>Food for sharing</h1>
      <p className="intro">Claim unsold portions after pickup closes, then mark them collected before the consume-by time. Food past its consume-by time is always excluded.</p>
      {error && <p role="alert" className="notice error">{error}</p>}
      {loading && <p className="notice">Loading safe-to-donate food…</p>}

      <div className="section-heading">
        <div><h2>Available to claim</h2><span className="muted">Unclaimed portions safe for collection</span></div>
      </div>
      {!loading && !error && eligible.length === 0 && <div className="empty-state">No safe-to-donate portions are available right now.</div>}
      {!loading && eligible.length > 0 && (
        <div className="listing-grid">{eligible.map((listing) => (
          <article className="panel" key={listing.id}>
            <span className="tag">safe to collect</span>
            <h3>{listing.title}</h3>
            <p>{listing.quantity} portions · consume by {formatDateTime(listing.consume_by)}</p>
            <button className="button" disabled={workingId === listing.id} onClick={() => claim(listing)}>
              {workingId === listing.id ? "Claiming…" : `Claim ${listing.quantity} portions`}
            </button>
          </article>
        ))}</div>
      )}

      <div className="section-heading">
        <div><h2>Your donation claims</h2><span className="muted">Each listing can be claimed only once</span></div>
      </div>
      {!loading && !error && donations.length === 0 && <div className="empty-state">You have not claimed any portions yet.</div>}
      {!loading && donations.length > 0 && (
        <div className="listing-grid">{donations.map((donation) => (
          <article className="panel" key={donation.id}>
            <span className="tag">{donation.status}</span>
            <h3>{donation.listing_title ?? "Food donation"}</h3>
            <p>{donation.quantity} portions · claimed {formatDateTime(donation.claimed_at)}</p>
            {donation.status === "pending" && <button
              className="button"
              disabled={workingId === donation.id}
              onClick={() => collect(donation)}
            >
              {workingId === donation.id ? "Updating…" : "Mark collected"}
            </button>}
            {donation.status === "collected" && donation.collected_at && <p className="muted">Collected {formatDateTime(donation.collected_at)}</p>}
          </article>
        ))}</div>
      )}
    </section>
  );
}
