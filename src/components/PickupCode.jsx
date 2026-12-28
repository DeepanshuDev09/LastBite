import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function PickupCode({ code }) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState("");

  useEffect(() => {
    let active = true;
    setQrError("");
    QRCode.toDataURL(code, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: "M",
    })
      .then((dataUrl) => { if (active) setQrDataUrl(dataUrl); })
      .catch(() => { if (active) setQrError("Could not generate the pickup QR code."); });
    return () => { active = false; };
  }, [code]);

  return (
    <div className="pickup-code-panel">
      {qrDataUrl && <img className="pickup-qr" src={qrDataUrl} alt={`QR code containing pickup code ${code}`} />}
      {qrError && <p role="alert" className="notice error">{qrError}</p>}
      <div className="code-box" aria-label={`Pickup code ${code}`}>{code}</div>
    </div>
  );
}
