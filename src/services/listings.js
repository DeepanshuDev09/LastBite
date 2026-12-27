import { demoListings } from "../data/demoData.js";
import { isSupabaseConfigured, supabase } from "./supabase.js";

export async function getListings() {
  const localListings = JSON.parse(localStorage.getItem("lastbite-local-listings") ?? "[]");
  if (!isSupabaseConfigured) return [...localListings, ...demoListings];
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .gt("consume_by", new Date().toISOString())
    .order("pickup_deadline", { ascending: true });
  if (error) throw new Error(`Could not load listings from Supabase: ${error.message}`);
  return [...localListings, ...(data ?? [])];
}

export async function getListing(id) {
  const localListings = JSON.parse(localStorage.getItem("lastbite-local-listings") ?? "[]");
  const local = [...localListings, ...demoListings].find((listing) => listing.id === id);
  if (local && new Date(local.consume_by).getTime() > Date.now() && new Date(local.pickup_deadline).getTime() > Date.now()) return local;
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .eq("id", id)
    .gt("consume_by", new Date().toISOString())
    .gt("pickup_deadline", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`Could not load this listing from Supabase: ${error.message}`);
  return data;
}

export function visibleListings(listings) {
  const now = Date.now();
  return listings.filter((listing) =>
    new Date(listing.consume_by).getTime() > now && new Date(listing.pickup_deadline).getTime() > now,
  );
}
