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
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [listingType, setListingType] = useState("regular");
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
    const contentsSummary = String(form.get("contents_summary") ?? "").trim();
    const originalValue = Number(form.get("original_value"));
    if (currentUser.role !== "seller") return setError("Only seller accounts can create listings.");
    if (!title || title.length > 120) return setError("Enter a food name between 1 and 120 characters.");
    if (!Number.isInteger(price) || price < 40) return setError("Listing price must be at least ₹40 in whole rupees.");
    if (!Number.isInteger(quantity) || quantity < 1) return setError("Enter at least one portion.");
    const foodType = String(form.get("food_type") ?? "");
    if (!["veg", "non-veg", "egg"].includes(foodType)) return setError("Choose a food type.");
    if (!["regular", "surprise_bag"].includes(listingType)) return setError("Choose a listing type.");
    if (listingType === "surprise_bag") {
      if (!contentsSummary || contentsSummary.length > 500) return setError("Enter a surprise bag contents summary between 1 and 500 characters.");
      if (!Number.isInteger(originalValue) || originalValue < price) return setError("Original value must be at least the flat surprise bag price.");
    }
    if (Number.isNaN(prepared.getTime())) return setError("Enter a valid prepared-at time.");
    if (prepared.getTime() > Date.now()) return setError("Prepared at cannot be in the future.");
    if (Number.isNaN(deadline.getTime())) return setError("Enter a valid pickup deadline.");
    if (deadline.getTime() <= Date.now()) return setError("Pickup deadline must be in the future.");
    if (Number.isNaN(consume.getTime())) return setError("Enter a valid consume-by time.");
    if (consume.getTime() < deadline.getTime() + hour) return setError("Consume-by must be at least 1 hour after pickup deadline.");
    if (photo && !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      return setError("Listing photo must be a JPG, PNG or WebP image.");
    }
    if (photo && photo.size > 2 * 1024 * 1024) {
      return setError("Listing photo must be 2 MB or smaller.");
    }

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
        photo,
        food_type: foodType,
        listing_type: listingType,
        contents_summary: listingType === "surprise_bag" ? contentsSummary : null,
        original_value: listingType === "surprise_bag" ? originalValue : null,
      });
      formElement.reset();
      setPhoto(null);
      setPhotoPreview("");
      setListingType("regular");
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
        <label>Listing type
          <select name="listing_type" required value={listingType} onChange={(event) => setListingType(event.target.value)}>
            <option value="regular">Regular food listing</option>
            <option value="surprise_bag">Surprise bag</option>
          </select>
        </label>
        <label>{listingType === "surprise_bag" ? "Flat surprise bag price (whole ₹, minimum ₹40)" : "Original price (whole ₹, minimum ₹40)"}
          <input name="price" type="number" min="40" step="1" required />
        </label>
        {listingType === "surprise_bag" && <>
          <label>Contents summary<textarea name="contents_summary" required maxLength="500" rows="3" placeholder="e.g. Mixed bakery items and a fruit bowl" /></label>
          <label>Original value (whole ₹)<input name="original_value" type="number" min="40" step="1" required /></label>
          <p className="notice">Surprise bag price stays flat. Tasting is not available for surprise bags.</p>
        </>}
        <label>Portions available<input name="quantity" type="number" min="1" step="1" required /></label>
        <label>Prepared at<input name="prepared_at" type="datetime-local" required defaultValue={asLocalInput(new Date())} /></label>
        <label>Pickup deadline<input type="datetime-local" required value={pickupDeadline} onChange={(event) => setPickupDeadline(event.target.value)} /></label>
        <label>Consume by<input type="datetime-local" required value={consumeBy} onChange={(event) => setConsumeBy(event.target.value)} /></label>
        <label>{listingType === "surprise_bag" ? "All possible allergens, comma separated" : "Allergens, comma separated"}
          <input name="allergens" placeholder="dairy, peanuts" />
        </label>
        <label>Food type
          <select name="food_type" required defaultValue="">
            <option value="" disabled>Choose a food type</option>
            <option value="veg">Veg</option>
            <option value="non-veg">Non-veg</option>
            <option value="egg">Egg</option>
          </select>
        </label>
        <label><span><input name="taste_available" type="checkbox" disabled={listingType === "surprise_bag"} /> Allow a taste before payment</span></label>
        <label>Listing photo (JPG, PNG or WebP, max 2 MB)
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setPhoto(file);
              setPhotoPreview(file ? URL.createObjectURL(file) : "");
            }}
          />
        </label>
        {photoPreview && <img className="photo-preview" src={photoPreview} alt="Listing preview" />}
        {error && <p role="alert" className="notice error">{error}</p>}
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? "Saving listing…" : "Create listing"}
        </button>
        <p className="muted">Listings are checked again by the database before they are saved.</p>
      </form>
    </section>
  );
}
