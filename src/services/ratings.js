import { isSupabaseConfigured, supabase } from "./supabase.js";

function requireSupabase() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to view ratings.");
  return supabase;
}

export async function getSellerRatings(sellerId) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("get_seller_ratings", {
    p_seller_id: sellerId,
  });
  if (error) throw new Error(`Could not load ratings: ${error.message}`);
  return data ?? [];
}

export async function getSellerRatingSummary(sellerId) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("get_seller_rating_summary", {
    p_seller_id: sellerId,
  });
  if (error) throw new Error(`Could not load rating summary: ${error.message}`);
  return Array.isArray(data) ? data[0] ?? {
    average_rating: null,
    rating_count: 0,
    flagged: false,
    flagged_at: null,
    freshness_complaints_30d: 0,
    freshness_customers_30d: 0,
  } : data;
}
