import React from "react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import { createListing } from "../../services/listings.js";

const hour = 60 * 60 * 1000;
const asLocalInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

export default function AddListing() {
  const { currentUser } = useApp();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitInFlight = useRef(false);
  const [pickupDeadline, setPickupDeadline] = useState(() => asLocalInput(new Date(Date.now() + 3 * hour)));
  const [consumeBy, setConsumeBy] = useState(() => asLocalInput(new Date(Date.now() + 5 * hour)));

  async function submit(event) {
    event.preventDefault();
    if (submitInFlight.current) return;
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") ?? "").trim();
    const price = Number(form.get("price"));
    const quantity = Number(form.get("quantity"));
    const prepared = new Date(String(form.get("prepared_at") ?? ""));
    const deadline = new Date(pickupDeadline);
    const consume = new Date(consumeBy);
    if (currentUser.role !== "seller") return setError("Only seller accounts can create listings.");
    if (!title || title.length > 120) return setError("Enter a food name between 1 and 120 characters.");
    if (!Number.isInteger(price) || price < 40) return setError("Listing price must be at least ₹40 in whole rupees.");
    if (!Number.isInteger(quantity) || quantity < 1) return setError("Enter at least one portion.");
    if (Number.isNaN(prepared.getTime())) return setError("Enter a valid prepared-at time.");
    if (prepared.getTime() > Date.now()) return setError("Prepared at cannot be in the future.");
    if (Number.isNaN(deadline.getTime())) return setError("Enter a valid pickup deadline.");
    if (deadline.getTime() <= Date.now()) return setError("Pickup deadline must be in the future.");
    if (Number.isNaN(consume.getTime())) return setError("Enter a valid consume-by time.");
    if (consume.getTime() < deadline.getTime() + hour) return setError("Consume-by must be at least 1 hour after pickup deadline.");

    submitInFlight.current = true;
    setSubmitting(true);
    try {
      await createListing({
        title,
        quantity,
        price,
        prepared_at: prepared.toISOString(),
        pickup_deadline: deadline.toISOString(),
        consume_by: consume.toISOString(),
        allergens: String(form.get("allergens") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
        taste_available: form.get("taste_available") === "on",
      });
      formElement.reset();
      navigate("/seller/listings", { state: { notice: "Listing saved. It now appears in your listings." } });
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section>
      <span className="eyebrow">For neighbourhood kitchens</span>
      <h1>Give good food<br />a second chance.</h1>
      <p className="intro">List surplus portions for nearby customers. Unsold food can be offered to an NGO before its consume-by time.</p>
      <p><Link className="muted" to="/seller/listings">View your listings</Link></p>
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
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? "Saving listing…" : "Create listing"}
        </button>
        <p className="muted">Listings are checked again by the database before they are saved.</p>
      </form>
    </section>
  );
}
