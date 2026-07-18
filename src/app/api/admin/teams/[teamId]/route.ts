import { NextResponse } from "next/server";
import { requireApiRole, addAuditEvent } from "@/lib/api-auth";
import { z } from "zod";

const teamReviewActionSchema = z.object({
    action: z.enum(["approve", "reject"]),
    reason: z.string().optional(),
});

export async function POST(
    request: Request,
    { params }: { params: { teamId: string } },
) {
    const auth = await requireApiRole(["admin"]);
    if ("error" in auth) return auth.error;

    const parsed = teamReviewActionSchema.safeParse(await request.json());
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Invalid request." },
            { status: 422 },
        );
    }
    const { action, reason } = parsed.data;
    const teamId = params.teamId;

    // Get team
    const { data: team } = await auth.admin
        .from("teams")
        .select("id, status")
        .eq("id", teamId)
        .maybeSingle();
    if (!team || team.status !== "under_review") {
        return NextResponse.json(
            { error: "Team not found or not in review status." },
            { status: 404 },
        );
    }

    // Approve or reject
    const newStatus = action === "approve" ? "active" : "rejected";
    const { error } = await auth.admin
        .from("teams")
        .update({ status: newStatus })
        .eq("id", teamId);

    if (error) {
        return NextResponse.json(
            { error: `Could not ${action} team.` },
            { status: 500 },
        );
    }

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "team_reviewed",
        entityType: "team",
        entityId: teamId,
        metadata: { decision: action, reason: reason || null },
    });

    return NextResponse.json({
        success: true,
        action,
        message: `Team has been ${action}ed.`,
    });
}
