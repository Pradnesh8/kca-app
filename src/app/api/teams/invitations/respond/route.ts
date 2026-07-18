import { NextResponse } from "next/server";
import { addAuditEvent, requireApiUser } from "@/lib/api-auth";
import { z } from "zod";

const invitationActionSchema = z.object({
    invitationId: z.string().uuid(),
    action: z.enum(["accept", "decline"]),
});

export async function POST(request: Request) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const parsed = invitationActionSchema.safeParse(await request.json());
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Invalid invitation response." },
            { status: 422 },
        );
    }
    const { invitationId, action } = parsed.data;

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

    // Get invitation
    const { data: invitation } = await auth.admin
        .from("team_memberships")
        .select("id, team_id, player_id, status, expires_at")
        .eq("id", invitationId)
        .maybeSingle();
    if (!invitation) {
        return NextResponse.json(
            { error: "Invitation not found." },
            { status: 404 },
        );
    }

    // Verify the invitation is for the current player
    if (invitation.player_id !== currentPlayer.id) {
        return NextResponse.json(
            { error: "This invitation is not for you." },
            { status: 403 },
        );
    }

    // Check invitation hasn't expired
    if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
        return NextResponse.json(
            { error: "This invitation has expired." },
            { status: 410 },
        );
    }

    if (action === "decline") {
        // Delete the invitation
        const { error } = await auth.admin
            .from("team_memberships")
            .delete()
            .eq("id", invitationId);
        if (error) {
            return NextResponse.json(
                { error: "Could not decline invitation." },
                { status: 500 },
            );
        }

        await addAuditEvent(auth.admin, {
            actorId: auth.user.id,
            action: "team_member_accepted",
            entityType: "team_membership",
            entityId: invitationId,
            metadata: { action: "declined" },
        });

        return NextResponse.json({ success: true, action: "declined" });
    }

    // Accept invitation
    if (action === "accept") {
        // Check player doesn't already have an active team
        const { data: existingMembership } = await auth.admin
            .from("team_memberships")
            .select("id")
            .eq("player_id", currentPlayer.id)
            .eq("status", "active")
            .maybeSingle();
        if (existingMembership) {
            return NextResponse.json(
                { error: "You are already a member of another active team." },
                { status: 409 },
            );
        }

        // Update membership to active
        const { error } = await auth.admin
            .from("team_memberships")
            .update({
                status: "active",
                accepted_at: new Date().toISOString(),
                expires_at: null,
            })
            .eq("id", invitationId);

        if (error) {
            return NextResponse.json(
                { error: "Could not accept invitation." },
                { status: 500 },
            );
        }

        await addAuditEvent(auth.admin, {
            actorId: auth.user.id,
            action: "team_member_accepted",
            entityType: "team_membership",
            entityId: invitationId,
            metadata: { teamId: invitation.team_id, action: "accepted" },
        });

        return NextResponse.json({ success: true, action: "accepted" });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
