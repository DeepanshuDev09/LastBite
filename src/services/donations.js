import { isSupabaseConfigured, supabase } from "./supabase.js";
import { expireBookings } from "./bookings.js";
import { getListings } from "./listings.js";

function requireSupabase() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to manage donations.");
  return supabase;
}

function unwrapDonation(data, message) {
  const donation = Array.isArray(data) ? data[0] : data;
  if (!donation) throw new Error(message);
  return donation;
}

export async function getDonationCandidates() {
  const listings = await getListings();
  const now = Date.now();
  return listings.filter((listing) =>
    new Date(listing.pickup_deadline).getTime() <= now
      && new Date(listing.consume_by).getTime() > now
      && listing.quantity > 0,
  );
}

export async function getMyDonations(ngoId) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client
    .from("donations")
    .select("*")
    .eq("ngo_id", ngoId)
    .order("claimed_at", { ascending: false });
  if (error) throw new Error(`Could not load your donation claims: ${error.message}`);
  return data ?? [];
}

export async function claimDonation(listingId) {
  const client = requireSupabase();
  await expireBookings();
  const { data, error } = await client.rpc("claim_donation", { p_listing_id: listingId });
  if (error) throw new Error(error.message);
  return unwrapDonation(data, "The donation claim was not returned by the server.");
}

export async function markDonationCollected(donationId) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("mark_donation_collected", { p_donation_id: donationId });
  if (error) throw new Error(error.message);
  return unwrapDonation(data, "The updated donation was not returned by the server.");
}
