"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function PlayerCard({ kcaId, name }: { kcaId: string; name: string }) {
  const [qr, setQr] = useState("");
  const verifyUrl = typeof window === "undefined" ? "" : `${window.location.origin}/verify/${kcaId}`;
  useEffect(() => { if (verifyUrl) void QRCode.toDataURL(verifyUrl, { width: 176, margin: 1, color: { dark: "#10221e", light: "#ffffff" } }).then(setQr); }, [verifyUrl]);
  return <section className="kca-card" id="kca-card">
    <div><span className="card-overline">Kamothe Cricket Association</span><strong>{kcaId}</strong><h2>{name}</h2><p>Verified player identity</p></div>
    <div className="qr-wrap">{qr ? <img src={qr} alt={`QR code to verify ${kcaId}`} /> : <span>Preparing QR…</span>}<small>Scan to verify</small></div>
    <button className="button button-light print-button" onClick={() => window.print()}>Print card</button>
  </section>;
}
