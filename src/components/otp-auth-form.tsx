"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient, normalizeIndianMobile } from "@/lib/supabase";

type Props = { mode: "register" | "sign-in" };

export function OtpAuthForm({ mode }: Props) {
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"mobile" | "code">("mobile");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = !createClient();

  async function sendOtp(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const phone = normalizeIndianMobile(mobile);
    if (!/^\+91[6-9]\d{9}$/.test(phone)) return setError("Enter a valid Indian mobile number.");
    const supabase = createClient();
    if (!supabase) return router.push("/dashboard?preview=1");
    setBusy(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    setBusy(false);
    if (otpError) return setError(otpError.message);
    setStep("code");
  }

  async function verifyOtp(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const supabase = createClient();
    if (!supabase) return router.push("/dashboard?preview=1");
    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ phone: normalizeIndianMobile(mobile), token: code, type: "sms" });
    setBusy(false);
    if (verifyError) return setError(verifyError.message);
    router.replace("/dashboard"); router.refresh();
  }

  if (step === "code") return <form className="auth-form" onSubmit={verifyOtp}>
    <div className="feature-number">✓</div><h2>Enter your OTP.</h2>
    <p className="form-note">We sent a verification code to {normalizeIndianMobile(mobile)}.</p>
    <div className="field"><label htmlFor="otp">One-time password</label><input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="6-digit code" required /></div>
    {error && <p className="form-error">{error}</p>}
    <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify and continue"}</button>
    <button className="text-button" type="button" onClick={() => setStep("mobile")}>Use another number</button>
  </form>;

  return <form className="auth-form" onSubmit={sendOtp}>
    <div className="field"><label htmlFor="mobile">Mobile number</label><input id="mobile" type="tel" inputMode="tel" autoComplete="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="+91 98765 43210" required /></div>
    {error && <p className="form-error">{error}</p>}
    <p className="form-note">{preview ? "Preview mode is active because Supabase has not been configured." : mode === "register" ? "By continuing, you agree to KCA’s registration and privacy terms." : "Use the mobile number connected to your KCA profile."}</p>
    <button className="button button-primary" type="submit" disabled={busy}>{preview ? "Open dashboard preview" : busy ? "Sending…" : "Send OTP →"}</button>
  </form>;
}
