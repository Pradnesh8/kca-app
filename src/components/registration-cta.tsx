"use client";

import Link from "next/link";
import { useState } from "react";

export function RegistrationCta() {
  const [showInfo, setShowInfo] = useState(false);
  return <>
    <div className="hero-actions"><Link href="/register" className="button button-primary">Start player registration <span aria-hidden>↗</span></Link><button className="button button-light" onClick={() => setShowInfo(true)}>I’m a captain</button></div>
    {showInfo && <div role="dialog" aria-modal="true" className="modal-backdrop" onClick={() => setShowInfo(false)}><div className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setShowInfo(false)} aria-label="Close">×</button><span className="eyebrow">Team registration</span><h2>Every team starts with verified players.</h2><p>Captain accounts and one-time team registration open after the player registry is live. Start by registering your own KCA identity.</p><Link href="/register" className="button button-primary">Register as a player</Link></div></div>}
  </>;
}
