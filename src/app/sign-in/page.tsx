import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { OtpAuthForm } from "@/components/otp-auth-form";

export default function SignInPage() {
  return <div className="page-shell"><SiteHeader /><main className="auth-wrap"><div className="eyebrow">Player / captain login</div><h1>Welcome back.</h1><p className="lead">Use the mobile number connected to your KCA profile.</p><OtpAuthForm mode="sign-in" /><p className="form-note" style={{ marginTop: 20 }}>New to KCA? <Link href="/register" className="inline-link">Register as a player.</Link></p></main></div>;
}
