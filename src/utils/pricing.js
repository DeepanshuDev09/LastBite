export function getDiscountPercent(listing, at = Date.now()) {
  const start = new Date(listing.created_at).getTime();
  const deadline = new Date(listing.pickup_deadline).getTime();
  const progress = deadline <= start ? 1 : Math.max(0, Math.min(1, (at - start) / (deadline - start)));
  return 30 + progress * 20;
}

export function getCurrentPrice(listing, at = Date.now()) {
  return Math.round(listing.price * (1 - getDiscountPercent(listing, at) / 100));
}
