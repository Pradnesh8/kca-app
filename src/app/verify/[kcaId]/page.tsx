import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { createAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export default async function VerifyKcaIdPage({ params }: { params: Promise<{ kcaId: string }> }) {
  const { kcaId } = await params;
  const safeKcaId = kcaId.toUpperCase();
  let player: { kca_id: string; first_name: string; last_name: string } | null = null;
  if (/^KCA-\d{6,}$/.test(safeKcaId)) {
    try {
      const admin = createAdminClient();
      const response = await admin.from("players").select("kca_id, first_name, last_name").eq("kca_id", safeKcaId).eq("status", "verified").maybeSingle();
      player = response.data;
    } catch { /* Configuration details should not be exposed from a public verification page. */ }
  }
  return <div className="page-shell"><SiteHeader /><main className="verify-wrap"><div className={`verify-mark ${player ? "valid" : "invalid"}`}>{player ? "✓" : "!"}</div><div className="eyebrow">KCA player ID verification</div><h1>{player ? "Valid KCA identity" : "KCA ID not verified"}</h1>{player ? <><p className="lead"><strong>{player.first_name} {player.last_name}</strong> holds the active KCA player identity <strong>{player.kca_id}</strong>.</p><p className="form-note">For privacy, this page does not disclose mobile numbers, documents, date of birth, team history or payment details.</p></> : <p className="lead">We could not confirm this KCA ID. Check the code and contact Kamothe Cricket Association if you need assistance.</p>}<Link href="/" className="button button-primary">Go to KCA home</Link></main></div>;
}
