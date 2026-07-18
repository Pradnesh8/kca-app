import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import TeamCreationForm from "@/components/team-creation-form";
import CaptainTeamClient from "@/components/captain-team-client";
import styles from "./page.module.css";

export const metadata = {
    title: "Captain Dashboard | KCA",
    description: "Manage your team",
};

interface SiteSettings {
    [key: string]: number;
}

interface TeamWithDetails {
    id: string;
    name: string;
    status: string;
    city: string;
    contact_person: string;
    created_at: string;
    captain_player_id: string;
}

async function getTeam(userId: string): Promise<TeamWithDetails | null> {
    const admin = createAdminClient();
    const { data: player } = await admin
        .from("players")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

    if (!player) return null;

    const { data: team } = await admin
        .from("teams")
        .select(
            "id, name, status, city, contact_person, created_at, captain_player_id",
        )
        .eq("captain_player_id", player.id)
        .in("status", ["under_review", "active"])
        .maybeSingle();

    return team;
}

async function getTeamSettings() {
    const admin = createAdminClient();
    const { data: settings } = await admin
        .from("site_settings")
        .select("key, value")
        .in("key", ["team_registration_fee_paise"]);

    const result: SiteSettings = {};
    settings?.forEach((s) => {
        result[s.key] = parseInt(s.value, 10);
    });
    return result;
}

export default async function CaptainDashboard() {
    const supabase = await createServerSupabaseClient();
    if (!supabase) redirect("/sign-in");

    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/sign-in");

    const team = await getTeam(user.id);
    const settings = await getTeamSettings();
    const feePaise = settings.team_registration_fee_paise ?? 100000;

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Team Management</h1>
            </div>

            {!team ? (
                <div className={styles.noTeam}>
                    <p>You haven&apos;t created a team yet.</p>
                    <TeamCreationForm
                        feePaise={feePaise}
                        razorpayKeyId={
                            process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || ""
                        }
                    />
                </div>
            ) : (
                <>
                    <div className={styles.teamCard}>
                        <div className={styles.teamHeader}>
                            <div>
                                <h2>{team.name}</h2>
                                <p className={styles.city}>{team.city}</p>
                            </div>
                            <span
                                className={`${styles.status} ${styles[team.status]}`}
                            >
                                {team.status === "under_review"
                                    ? "Pending Approval"
                                    : "Active"}
                            </span>
                        </div>

                        <div className={styles.teamInfo}>
                            <div className={styles.infoRow}>
                                <strong>Contact:</strong> {team.contact_person}
                            </div>
                            <div className={styles.infoRow}>
                                <strong>Created:</strong>{" "}
                                {new Date(team.created_at).toLocaleDateString()}
                            </div>
                        </div>
                    </div>

                    <div style={{ marginTop: "2rem" }}>
                        <CaptainTeamClient
                            teamId={team.id}
                            captainPlayerId={team.captain_player_id}
                        />
                    </div>
                </>
            )}
        </div>
    );
}
