import { indiaDay } from "../utils/time.js";
import { getCurrentPrice } from "../utils/pricing.js";
import { createPickupCode } from "../utils/pickupCode.js";

export function createDemoBooking({ listing, customer, wantsTaste, existingBookings }) {
  if (customer.role !== "customer") throw new Error("Only demo customers can make a booking.");
  if (new Date(listing.consume_by).getTime() <= Date.now()) throw new Error("This food is past its consume-by time.");
  if (new Date(listing.pickup_deadline).getTime() <= Date.now()) throw new Error("The pickup deadline has passed.");
  const outstanding = existingBookings.filter((booking) => booking.listing_id === listing.id && booking.status === "reserved").length;
  if (listing.quantity <= outstanding) throw new Error("No portions are left to reserve.");
  if (wantsTaste && !listing.taste_available) throw new Error("Tasting is not available for this listing.");
  if (wantsTaste && existingBookings.filter((booking) =>
    booking.customer_id === customer.id && booking.wants_taste && indiaDay(new Date(booking.created_at)) === indiaDay(),
  ).length >= 2) throw new Error("Daily taste booking limit reached (2 per customer, India time).");

  const now = new Date();
  const expiresAt = Math.min(now.getTime() + 20 * 60 * 1000, new Date(listing.pickup_deadline).getTime());
  const lockedPrice = getCurrentPrice(listing, now.getTime());
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `${now.getTime()}-${Math.random().toString(16).slice(2)}`,
    listing_id: listing.id,
    listing_title: listing.title,
    listing_seller_id: listing.seller_id,
    customer_id: customer.id,
    pickup_code: createPickupCode(),
    locked_price: lockedPrice,
    token_amount: 10,
    wants_taste: wantsTaste,
    status: "reserved",
    created_at: now.toISOString(),
    expires_at: new Date(expiresAt).toISOString(),
  };
}
