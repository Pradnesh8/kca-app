import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";

export async function GET() {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    // Get current player
    const { data: currentPlayer } = await auth.admin
        .from("players")
        .select("id")
        .eq("user_id", auth.user.id)
        .maybeSingle();
    if (!currentPlayer) {
        return NextResponse.json(
            { error: "Player record not found." },
            { status: 403 },
        );
    }

    // Get pending invitations
    const { data: invitations, error } = await auth.admin
        .from("team_memberships")
        .select(
            "id, team_id, status, invited_at, expires_at, teams!inner(name, captain_player_id, players!teams_captain_player_id_fkey(first_name, last_name))",
        )
        .eq("player_id", currentPlayer.id)
        .eq("status", "invited")
        .order("invited_at", { ascending: false });

    if (error) {
        console.error("Failed to fetch invitations", error);
        return NextResponse.json(
            { error: "Could not load invitations." },
            { status: 500 },
        );
    }

    // Format response
    const formattedInvitations = invitations.map((inv: any) => ({
        id: inv.id,
        teamId: inv.team_id,
        teamName: inv.teams?.name,
        captainName: `${inv.teams?.players?.first_name} ${inv.teams?.players?.last_name}`,
        status: inv.status,
        invitedAt: inv.invited_at,
        expiresAt: inv.expires_at,
    }));

    return NextResponse.json({ invitations: formattedInvitations });
}
