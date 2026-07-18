import { NextResponse } from "next/server";
import { addAuditEvent, requireApiUser } from "@/lib/api-auth";
import { transferCaptaincySchema } from "@/lib/validation";

export async function POST(
    request: Request,
    { params }: { params: { teamId: string } },
) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const parsed = transferCaptaincySchema.safeParse(await request.json());
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Invalid request." },
            { status: 422 },
        );
    }
    const { newCaptainPlayerId } = parsed.data;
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

    // Check authorization: must be current captain
    if (team.captain_player_id !== currentPlayer.id) {
        return NextResponse.json(
            { error: "Only the captain can transfer captaincy." },
            { status: 403 },
        );
    }

    // New captain must be an active member
    const { data: newCaptainMembership } = await auth.admin
        .from("team_memberships")
        .select("id")
        .eq("team_id", teamId)
        .eq("player_id", newCaptainPlayerId)
        .eq("status", "active")
        .maybeSingle();
    if (!newCaptainMembership) {
        return NextResponse.json(
            { error: "New captain must be an active team member." },
            { status: 409 },
        );
    }

    // Transfer captaincy
    const { error } = await auth.admin
        .from("teams")
        .update({ captain_player_id: newCaptainPlayerId })
        .eq("id", teamId);

    if (error) {
        return NextResponse.json(
            { error: "Could not transfer captaincy." },
            { status: 500 },
        );
    }

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "team_changed",
        entityType: "team",
        entityId: teamId,
        metadata: { action: "captaincy_transferred", newCaptainPlayerId },
    });

    return NextResponse.json({ success: true });
}
