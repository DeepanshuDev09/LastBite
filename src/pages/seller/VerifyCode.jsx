import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { getBalanceDue } from "../../services/payments.js";
import { declineTasteBooking, verifyPickupCode } from "../../services/bookings.js";

export default function VerifyCode() {
  const [code, setCode] = useState("");
  const [booking, setBooking] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [declineReason, setDeclineReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanFrameRef = useRef(null);

  function stopCamera() {
    if (scanFrameRef.current) {
      cancelAnimationFrame(scanFrameRef.current);
      scanFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
  }

  useEffect(() => () => {
    if (scanFrameRef.current) cancelAnimationFrame(scanFrameRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
  }, []);

  async function lookUpCode(pickupCode) {
    const trimmedCode = String(pickupCode ?? "").trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError("Enter or scan a valid six-digit pickup code.");
      return;
    }
    setMessage("");
    setError("");
    setBooking(null);
    setBusy(true);
    try {
      const match = await verifyPickupCode(trimmedCode);
      setBooking(match);
      setMessage("Active reservation found. Confirm pickup to complete it.");
    } catch (lookupError) {
      setError(lookupError.message);
    } finally {
      setBusy(false);
    }
  }

  async function lookUp(event) {
    event.preventDefault();
    await lookUpCode(code);
  }

  async function startCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera scanning is not supported in this browser. Use manual entry.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });

      function scanFrame() {
        const video = videoRef.current;
        if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
          scanFrameRef.current = requestAnimationFrame(scanFrame);
          return;
        }
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const detected = jsQR(image.data, image.width, image.height, {
          inversionAttempts: "dontInvert",
        });
        const scannedCode = detected?.data?.trim();
        if (/^\d{6}$/.test(scannedCode)) {
          stopCamera();
          setCode(scannedCode);
          void lookUpCode(scannedCode);
          return;
        }
        scanFrameRef.current = requestAnimationFrame(scanFrame);
      }
      scanFrameRef.current = requestAnimationFrame(scanFrame);
    } catch (cameraAccessError) {
      if (cameraAccessError?.name === "NotAllowedError" || cameraAccessError?.name === "PermissionDeniedError") {
        setCameraError("Camera access was denied. Allow camera permission or use manual entry.");
      } else if (cameraAccessError?.name === "NotFoundError") {
        setCameraError("No camera was found. Use manual entry.");
      } else {
        setCameraError(`Could not start the camera: ${cameraAccessError?.message ?? "Unknown camera error"}. Use manual entry.`);
      }
      stopCamera();
    }
  }

  async function completePickup() {
    if (!booking) return;
    setError("");
    setBusy(true);
    try {
      const completed = await verifyPickupCode(booking.pickup_code, true);
      setBooking(completed);
      setMessage(booking.wants_taste
        ? `Taste marked liked. Collect ₹${getBalanceDue(booking.locked_price, booking.token_amount)} balance at pickup.`
        : "Pickup verified. Booking marked completed.");
    } catch (completionError) {
      setBooking(null);
      setError(completionError.message);
    } finally {
      setBusy(false);
    }
  }

  async function declineTaste() {
    if (!booking || !declineReason.trim()) return;
    setError("");
    setBusy(true);
    try {
      const declined = await declineTasteBooking(booking.pickup_code, declineReason.trim());
      setBooking(declined);
      setMessage("Declined. The ₹10 mock token was refunded.");
      setDeclineReason("");
    } catch (declineError) {
      setBooking(null);
      setError(declineError.message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    stopCamera();
    setCode("");
    setBooking(null);
    setMessage("");
    setError("");
    setDeclineReason("");
  }

  return (
    <section>
      <span className="eyebrow">Seller workspace</span>
      <h1>Verify pickup</h1>
      <p className="intro">Enter a customer's six-digit pickup code to review the reservation and remaining balance.</p>
      <form className="form-stack panel" onSubmit={lookUp}>
        <div className="camera-controls">
          {!cameraOpen
            ? <button className="button secondary" type="button" onClick={startCamera} disabled={busy || Boolean(booking)}>Scan QR with camera</button>
            : <button className="button secondary" type="button" onClick={stopCamera}>Stop camera</button>}
        </div>
        {cameraOpen && (
          <div className="scanner-panel">
            <video ref={videoRef} className="scanner-video" muted playsInline />
            <p className="muted">Point the camera at the customer's pickup QR code.</p>
          </div>
        )}
        {cameraError && <p role="alert" className="notice error">{cameraError}</p>}
        <label>Pickup code
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength="6"
            required
            disabled={Boolean(booking) || busy}
          />
        </label>
        {!booking && <button className="button" type="submit" disabled={busy}>{busy ? "Checking…" : "Find reservation"}</button>}
        {error && <p role="alert" className="notice error">{error}</p>}
        {message && <p role="status" className="notice">{message}</p>}
        {booking && (
          <div className="booking-panel">
            <h2>{booking.listing_title ?? "Food reservation"}</h2>
            <div className="info-line"><span>Pickup code</span><strong>{booking.pickup_code}</strong></div>
            <div className="info-line"><span>Status</span><strong>{booking.status}</strong></div>
            <div className="info-line"><span>Locked price</span><strong>₹{booking.locked_price}</strong></div>
            <div className="info-line"><span>Mock token</span><strong>₹{booking.token_amount}</strong></div>
            <div className="info-line">
              <span>{booking.token_refunded ? "Balance due" : "Balance at pickup"}</span>
              <strong>₹{booking.token_refunded ? 0 : getBalanceDue(booking.locked_price, booking.token_amount)}</strong>
            </div>
            {booking.status === "reserved" && (booking.wants_taste ? <>
              <label>Reason if declined
                <textarea value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} maxLength={500} rows={3} disabled={busy} />
              </label>
              <div className="tag-row">
                <button className="button" type="button" onClick={completePickup} disabled={busy}>
                  {busy ? "Saving…" : `Liked: collect balance ₹${getBalanceDue(booking.locked_price, booking.token_amount)}`}
                </button>
                <button className="button secondary" type="button" onClick={declineTaste} disabled={busy || !declineReason.trim()}>
                  Declined
                </button>
              </div>
            </> : <button className="button" type="button" onClick={completePickup} disabled={busy}>
              {busy ? "Completing…" : "Mark pickup completed"}
            </button>)}
            {booking.status === "declined" && <>
              {booking.token_refunded && <p className="notice">₹{booking.token_amount} mock token refunded.</p>}
              {booking.decline_reason && <p className="muted">Decline reason: {booking.decline_reason}</p>}
            </>}
            <button className="button secondary" type="button" onClick={reset} disabled={busy}>Check another code</button>
          </div>
        )}
      </form>
    </section>
  );
}
