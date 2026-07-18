import { NextResponse } from "next/server";
import { addAuditEvent, requireApiUser } from "@/lib/api-auth";
import { z } from "zod";

const removeMemberSchema = z.object({
    memberId: z.string().uuid(),
});

export async function POST(
    request: Request,
    { params }: { params: { teamId: string } },
) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const parsed = removeMemberSchema.safeParse(await request.json());
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Invalid request." },
            { status: 422 },
        );
    }
    const { memberId } = parsed.data;
    const teamId = params.teamId;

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

    // Get team
    const { data: team } = await auth.admin
        .from("teams")
        .select("id, captain_player_id")
        .eq("id", teamId)
        .maybeSingle();
    if (!team) {
        return NextResponse.json({ error: "Team not found." }, { status: 404 });
    }

    // Check authorization: must be captain or admin
    const { data: profile } = await auth.admin
        .from("profiles")
        .select("role")
        .eq("id", auth.user.id)
        .maybeSingle();
    const isAdmin = profile?.role === "admin";
    const isCaptain = team.captain_player_id === currentPlayer.id;

    if (!isCaptain && !isAdmin) {
        return NextResponse.json(
            { error: "You don't have permission to remove members." },
            { status: 403 },
        );
    }

    // Can't remove captain
    if (memberId === team.captain_player_id) {
        return NextResponse.json(
            {
                error: "Cannot remove the team captain. Transfer captaincy first.",
            },
            { status: 409 },
        );
    }

    // Remove member
    const { error } = await auth.admin
        .from("team_memberships")
        .delete()
        .eq("team_id", teamId)
        .eq("player_id", memberId)
        .eq("status", "active");

    if (error) {
        return NextResponse.json(
            { error: "Could not remove member." },
            { status: 500 },
        );
    }

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "team_member_removed",
        entityType: "team_membership",
        metadata: { teamId, memberId },
    });

    return NextResponse.json({ success: true });
}
