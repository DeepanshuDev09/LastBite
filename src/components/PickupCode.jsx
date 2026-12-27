import React from "react";

export default function PickupCode({ code }) {
  return <div className="code-box" aria-label={`Pickup code ${code}`}>{code}</div>;
}
