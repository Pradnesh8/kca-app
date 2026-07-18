import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { PlayerCard } from "@/components/player-card";
import { PlayerRegistrationForm } from "@/components/player-registration-form";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import type { PlayerDocument, PlayerPayment } from "@/lib/types";

export default async function DashboardPage() {
    const supabase = await createServerSupabaseClient();
    if (!supabase)
        return (
            <DashboardShell
                mobile="+91 98765 43210"
                player={null}
                documents={[]}
                payments={[]}
                preview
            />
        );
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/sign-in");
    const { data: player } = await supabase
        .from("players")
        .select(
            "id, kca_id, first_name, last_name, date_of_birth, email, shirt_size, category, status, review_note, rejection_reason",
        )
        .eq("user_id", user.id)
        .maybeSingle();
    const { data: documents } = player
        ? await supabase
              .from("player_documents")
              .select("id, document_type, uploaded_at, last_four")
              .eq("player_id", player.id)
              .is("purged_at", null)
              .order("uploaded_at", { ascending: false })
        : { data: [] };
    const { data: payments } = player
        ? await supabase
              .from("payments")
              .select("id, amount_paise, status, provider, created_at")
              .eq("reference_id", player.id)
              .eq("purpose", "player_registration")
              .order("created_at", { ascending: false })
        : { data: [] };
    const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
    return (
        <DashboardShell
            mobile={user.phone ?? "Your verified mobile"}
            player={player}
            documents={(documents ?? []) as PlayerDocument[]}
            payments={(payments ?? []) as PlayerPayment[]}
            isAdmin={profile?.role === "admin"}
        />
    );
}

function DashboardShell({
    mobile,
    player,
    documents,
    payments,
    preview = false,
    isAdmin = false,
}: {
    mobile: string;
    player: any;
    documents: PlayerDocument[];
    payments: PlayerPayment[];
    preview?: boolean;
    isAdmin?: boolean;
}) {
    return (
        <div className="page-shell">
            <SiteHeader />
            <main className="dashboard-wrap">
                <div className="dashboard-hero">
                    <div>
                        <div className="eyebrow">Player dashboard</div>
                        <h1>
                            {preview
                                ? "Explore your KCA profile."
                                : player
                                  ? "Your KCA profile."
                                  : "Complete your player registration."}
                        </h1>
                        <p>
                            {preview
                                ? "This is a local preview. Configure Supabase to save a real player registration."
                                : "Keep your KCA player record, private verification documents and payment status in one place."}
                        </p>
                        {isAdmin && (
                            <Link
                                href="/admin"
                                className="button button-light"
                                style={{ marginTop: 16 }}
                            >
                                Open admin review queue
                            </Link>
                        )}
                    </div>
                    <div className="identity-chip">{mobile}</div>
                </div>
                {player?.status === "verified" && player.kca_id ? (
                    <PlayerCard
                        kcaId={player.kca_id}
                        name={`${player.first_name} ${player.last_name}`}
                    />
                ) : (
                    <PlayerRegistrationForm
                        player={player}
                        documents={documents}
                        payments={payments}
                        mobile={mobile}
                    />
                )}
            </main>
        </div>
    );
}
