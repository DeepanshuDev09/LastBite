import React from "react";
import { useState } from "react";
import { useApp } from "../../context/AppContext.jsx";

const hour = 60 * 60 * 1000;
const asLocalInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

export default function AddListing() {
  const { currentUser } = useApp();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pickupDeadline, setPickupDeadline] = useState(() => asLocalInput(new Date(Date.now() + 3 * hour)));
  const [consumeBy, setConsumeBy] = useState(() => asLocalInput(new Date(Date.now() + 5 * hour)));

  function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const price = Number(form.get("price"));
    const quantity = Number(form.get("quantity"));
    const deadline = new Date(pickupDeadline);
    const consume = new Date(consumeBy);
    if (currentUser.role !== "seller") return setError("Switch to the seller demo user to create a listing.");
    if (!Number.isInteger(price) || price < 40) return setError("Listing price must be at least ₹40 in whole rupees.");
    if (!Number.isInteger(quantity) || quantity < 1) return setError("Enter at least one portion.");
    if (deadline.getTime() <= Date.now()) return setError("Pickup deadline must be in the future.");
    if (consume.getTime() < deadline.getTime() + hour) return setError("Consume-by must be at least 1 hour after pickup deadline.");

    const listing = {
      id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
      seller_id: currentUser.id,
      title: String(form.get("title")).trim(),
      quantity,
      price,
      created_at: new Date().toISOString(),
      prepared_at: new Date(form.get("prepared_at")).toISOString(),
      pickup_deadline: deadline.toISOString(),
      consume_by: consume.toISOString(),
      allergens: String(form.get("allergens")).split(",").map((item) => item.trim()).filter(Boolean),
      taste_available: form.get("taste_available") === "on",
    };
    const drafts = JSON.parse(localStorage.getItem("lastbite-local-listings") ?? "[]");
    localStorage.setItem("lastbite-local-listings", JSON.stringify([listing, ...drafts]));
    setMessage("Listing saved in this browser's demo. The starting discount is 30% and increases to 50% by pickup.");
    event.currentTarget.reset();
  }

  return (
    <section>
      <span className="eyebrow">For neighbourhood kitchens</span>
      <h1>Give good food<br />a second chance.</h1>
      <p className="intro">List surplus portions for nearby customers. Unsold food can be offered to an NGO before its consume-by time.</p>
      <form className="form-stack panel" onSubmit={submit}>
        <label>Food name<input name="title" required maxLength="120" placeholder="e.g. Veg biryani bowl" /></label>
        <label>Original price (whole ₹, minimum ₹40)<input name="price" type="number" min="40" step="1" required /></label>
        <label>Portions available<input name="quantity" type="number" min="1" step="1" required /></label>
        <label>Prepared at<input name="prepared_at" type="datetime-local" required defaultValue={asLocalInput(new Date())} /></label>
        <label>Pickup deadline<input type="datetime-local" required value={pickupDeadline} onChange={(event) => setPickupDeadline(event.target.value)} /></label>
        <label>Consume by<input type="datetime-local" required value={consumeBy} onChange={(event) => setConsumeBy(event.target.value)} /></label>
        <label>Allergens, comma separated<input name="allergens" placeholder="dairy, peanuts" /></label>
        <label><span><input name="taste_available" type="checkbox" /> Allow a taste before payment</span></label>
        {error && <p role="alert" className="notice error">{error}</p>}
        {message && <p role="status" className="notice">{message}</p>}
        <button className="button" type="submit">Save demo listing</button>
        <p className="muted">Demo drafts stay in this browser. Supabase client writes are disabled by design.</p>
      </form>
    </section>
  );
}
