export function getDiscountPercent(listing, at = Date.now()) {
  if (listing.listing_type === "surprise_bag") return 0;
  const start = new Date(listing.created_at).getTime();
  const deadline = new Date(listing.pickup_deadline).getTime();
  const progress = deadline <= start ? 1 : Math.max(0, Math.min(1, (at - start) / (deadline - start)));
  return 30 + progress * 20;
}

export function getCurrentPrice(listing, at = Date.now()) {
  return Math.round(listing.price * (1 - getDiscountPercent(listing, at) / 100));
}

export function getNextPriceChangeAt(listing, at = Date.now()) {
  const start = new Date(listing.created_at).getTime();
  const deadline = new Date(listing.pickup_deadline).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(deadline) || at >= deadline) return deadline;

  const currentPrice = getCurrentPrice(listing, at);
  if (getCurrentPrice(listing, deadline) === currentPrice) return null;

  let low = at;
  let high = deadline;
  while (low < high) {
    const middle = Math.floor(low + (high - low) / 2);
    if (getCurrentPrice(listing, middle) === currentPrice) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return getCurrentPrice(listing, low) === currentPrice ? null : low;
}

export function getMinutesUntilNextPriceChange(listing, at = Date.now()) {
  const nextChangeAt = getNextPriceChangeAt(listing, at);
  if (!Number.isFinite(nextChangeAt) || nextChangeAt <= at) return null;
  return Math.max(1, Math.ceil((nextChangeAt - at) / 60000));
}
