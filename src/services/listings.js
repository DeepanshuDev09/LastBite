import { isSupabaseConfigured, supabase } from "./supabase.js";
import { expireBookingsBeforeRead } from "./bookings.js";

export async function getListings() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to browse listings.");
  await expireBookingsBeforeRead();
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .gt("quantity", 0)
    .gt("consume_by", new Date().toISOString())
    .order("pickup_deadline", { ascending: true });
  if (error) throw new Error(`Could not load listings from Supabase: ${error.message}`);
  return data ?? [];
}

export async function createListing(listing) {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to create listings.");

  const { data, error } = await supabase.rpc("create_listing", {
    p_title: listing.title,
    p_quantity: listing.quantity,
    p_price: listing.price,
    p_prepared_at: listing.prepared_at,
    p_consume_by: listing.consume_by,
    p_pickup_deadline: listing.pickup_deadline,
    p_allergens: listing.allergens,
    p_taste_available: listing.taste_available,
  });
  if (error) throw new Error(`Could not save listing: ${error.message}`);
  return data;
}

export async function getSellerListings(sellerId) {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to load your listings.");
  await expireBookingsBeforeRead();

  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load your listings from Supabase: ${error.message}`);
  return data ?? [];
}

export async function getListing(id) {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to load this listing.");
  await expireBookingsBeforeRead();
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .eq("id", id)
    .gt("quantity", 0)
    .gt("consume_by", new Date().toISOString())
    .gt("pickup_deadline", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`Could not load this listing from Supabase: ${error.message}`);
  return data;
}

export function visibleListings(listings) {
  const now = Date.now();
  return listings.filter((listing) =>
    listing.quantity > 0
      && new Date(listing.consume_by).getTime() > now
      && new Date(listing.pickup_deadline).getTime() > now,
  );
}
