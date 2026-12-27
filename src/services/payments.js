export function getBalanceDue(lockedPrice, tokenAmount = 10) {
  return Math.max(0, lockedPrice - tokenAmount);
}
