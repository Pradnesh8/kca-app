import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/api-auth";

export async function GET() {
    const auth = await requireApiRole(["admin"]);
    if ("error" in auth) return auth.error;

    // Get teams pending review
    const { data: teams, error } = await auth.admin
        .from("teams")
        .select(
            "id, name, city, contact_person, status, created_at, captain_player_id, players!teams_captain_player_id_fkey(first_name, last_name, kca_id)",
        )
        .eq("status", "under_review")
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Failed to fetch teams for review", error);
        return NextResponse.json(
            { error: "Could not load teams for review." },
            { status: 500 },
        );
    }

    // Format response with member counts
    const formattedTeams = await Promise.all(
        teams.map(async (team: any) => {
            const { count: memberCount } = await auth.admin
                .from("team_memberships")
                .select("id", { count: "exact", head: true })
                .eq("team_id", team.id)
                .eq("status", "active");

            return {
                id: team.id,
                name: team.name,
                city: team.city,
                contactPerson: team.contact_person,
                status: team.status,
                createdAt: team.created_at,
                captain: {
                    name: `${team.players?.first_name} ${team.players?.last_name}`,
                    kcaId: team.players?.kca_id,
                },
                memberCount: memberCount ?? 0,
            };
        }),
    );

    return NextResponse.json({ teams: formattedTeams });
}
