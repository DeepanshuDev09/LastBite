import { isSupabaseConfigured, supabase } from "./supabase.js";

function requireSupabase() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to reserve food.");
  return supabase;
}

export async function expireBookings() {
  const client = requireSupabase();
  const { error } = await client.rpc("expire_bookings");
  if (error) throw new Error(`Could not expire old booking holds: ${error.message}`);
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
  const { data, error } = await client.rpc("set_booking_status", {
    p_booking_id: bookingId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
  const booking = Array.isArray(data) ? data[0] : data;
  if (!booking) throw new Error("The updated booking was not returned by the server.");
  return booking;
}
