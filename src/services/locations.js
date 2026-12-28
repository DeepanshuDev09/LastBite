import { isSupabaseConfigured, supabase } from "./supabase.js";

function requireSupabase() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to manage shop locations.");
  return supabase;
}

export async function setSellerShopLocation(latitude, longitude) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("set_seller_shop_location", {
    p_latitude: latitude,
    p_longitude: longitude,
  });
  if (error) throw new Error(`Could not save shop location: ${error.message}`);
  const location = Array.isArray(data) ? data[0] : data;
  if (!location) throw new Error("The saved shop location was not returned.");
  return location;
}

export async function getAvailableSellerLocations() {
  const client = requireSupabase();
  const { data, error } = await client.rpc("get_available_seller_listings");
  if (error) throw new Error(`Could not load seller map locations: ${error.message}`);
  return data ?? [];
}
