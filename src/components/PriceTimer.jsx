import React from "react";
import { useEffect, useState } from "react";
import { timeLeft } from "../utils/time.js";

export default function PriceTimer({ deadline }) {
  const [, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return <span>{timeLeft(deadline)}</span>;
}
