import { isSupabaseConfigured, supabase } from "./supabase.js";
import { expireBookingsBeforeRead } from "./bookings.js";

const LISTING_PHOTO_BUCKET = "listing-photos";
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function getListingPhotoUrl(photoPath) {
  if (!photoPath || !supabase) return null;
  return supabase.storage.from(LISTING_PHOTO_BUCKET).getPublicUrl(photoPath).data.publicUrl;
}

async function uploadListingPhoto(photo) {
  if (!photo) return null;
  if (!ALLOWED_PHOTO_TYPES.has(photo.type)) {
    throw new Error("Listing photo must be a JPG, PNG or WebP image.");
  }
  if (photo.size > MAX_PHOTO_SIZE) {
    throw new Error("Listing photo must be 2 MB or smaller.");
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Sign in again before uploading a listing photo.");

  const extensionByType = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path = `${authData.user.id}/${id}.${extensionByType[photo.type]}`;
  const { error } = await supabase.storage
    .from(LISTING_PHOTO_BUCKET)
    .upload(path, photo, { contentType: photo.type, upsert: false });
  if (error) throw new Error(`Could not upload listing photo: ${error.message}`);
  return path;
}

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
  let photoPath = null;
  try {
    photoPath = await uploadListingPhoto(listing.photo);
    const { data, error } = await supabase.rpc("create_listing", {
      p_title: listing.title,
      p_quantity: listing.quantity,
      p_price: listing.price,
      p_prepared_at: listing.prepared_at,
      p_consume_by: listing.consume_by,
      p_pickup_deadline: listing.pickup_deadline,
      p_allergens: listing.allergens,
      p_taste_available: listing.taste_available,
      p_photo_path: photoPath,
      p_food_type: listing.food_type,
      p_listing_type: listing.listing_type,
      p_contents_summary: listing.contents_summary,
      p_original_value: listing.original_value,
    });
    if (error) throw new Error(`Could not save listing: ${error.message}`);
    return data;
  } catch (error) {
    if (photoPath) {
      await supabase.storage.from(LISTING_PHOTO_BUCKET).remove([photoPath]);
    }
    throw error;
  }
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
