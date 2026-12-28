import { isSupabaseConfigured, supabase } from "./supabase.js";

function requireSupabase() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to manage bookings.");
  return supabase;
}

export async function expireBookings() {
  const client = requireSupabase();
  const { error } = await client.rpc("expire_bookings");
  if (error) throw new Error(`Could not expire old booking holds: ${error.message}`);
}

export async function expireBookingsBeforeRead() {
  const client = requireSupabase();
  const { data, error } = await client.auth.getSession();
  if (error) throw new Error(`Could not check the session before loading listings: ${error.message}`);
  if (data.session) await expireBookings();
}

export async function reserveListing(listingId, wantsTaste) {
  const client = requireSupabase();
  await expireBookings();

  const { data, error } = await client.rpc("reserve_listing", {
    p_listing_id: listingId,
    p_wants_taste: wantsTaste,
  });
  if (error) throw new Error(error.message);
  const booking = Array.isArray(data) ? data[0] : data;
  if (!booking) throw new Error("The reservation was not returned by the server.");
  return booking;
}

export async function getMyBookings(customerId) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client
    .from("bookings")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load your bookings: ${error.message}`);
  return data ?? [];
}

export async function getSellerBookings(sellerId) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client
    .from("bookings")
    .select("*, listings!inner(seller_id)")
    .eq("listings.seller_id", sellerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load reservations: ${error.message}`);
  return data ?? [];
}

export async function setBookingStatus(bookingId, status) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client.rpc("set_booking_status", {
    p_booking_id: bookingId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
  const booking = Array.isArray(data) ? data[0] : data;
  if (!booking) throw new Error("The updated booking was not returned by the server.");
  return booking;
}

export async function verifyPickupCode(pickupCode, complete = false) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client.rpc("verify_pickup_code", {
    p_pickup_code: pickupCode,
    p_complete: complete,
  });
  if (error) throw new Error(error.message);
  const booking = Array.isArray(data) ? data[0] : data;
  if (!booking) throw new Error("The verified booking was not returned by the server.");
  return booking;
}

export async function declineTasteBooking(pickupCode, reason) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client.rpc("decline_taste_booking", {
    p_pickup_code: pickupCode,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  const booking = Array.isArray(data) ? data[0] : data;
  if (!booking) throw new Error("The declined booking was not returned by the server.");
  return booking;
}

export async function submitBookingRating(bookingId, rating, complaintType, comment) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("submit_booking_rating", {
    p_booking_id: bookingId,
    p_rating: rating,
    p_complaint_type: complaintType || null,
    p_comment: comment?.trim() || null,
  });
  if (error) throw new Error(error.message);
  const submitted = Array.isArray(data) ? data[0] : data;
  if (!submitted) throw new Error("The rating was not saved.");
  return submitted;
}

export async function getMyBookingRating(bookingId) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("get_my_booking_rating", {
    p_booking_id: bookingId,
  });
  if (error) throw new Error(`Could not load your rating: ${error.message}`);
  return Array.isArray(data) ? data[0] ?? null : data ?? null;
}
