import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { OtpAuthForm } from "@/components/otp-auth-form";

export default function RegisterPage() {
  return <div className="page-shell"><SiteHeader /><main className="auth-wrap"><div className="eyebrow">Player registration</div><h1>Start your KCA identity.</h1><p className="lead">Create an account with your Indian mobile number. We’ll use OTP sign-in to keep your profile secure.</p><OtpAuthForm mode="register" /><p className="form-note" style={{ marginTop: 20 }}>Already registered? <Link href="/sign-in" className="inline-link">Sign in here.</Link></p></main></div>;
}
