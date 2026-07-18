import { NextResponse } from "next/server";
import { z } from "zod";
import { addAuditEvent, requireApiRole } from "@/lib/api-auth";

const reviewSchema = z.object({
    playerId: z.string().uuid(),
    decision: z.enum(["verified", "needs_changes", "rejected"]),
    note: z.string().trim().max(800).optional(),
});

export async function GET() {
    const auth = await requireApiRole(["admin"]);
    if ("error" in auth) return auth.error;
    const { data: players, error } = await auth.admin
        .from("players")
        .select(
            "id, first_name, last_name, email, status, created_at, review_note, rejection_reason",
        )
        .eq("status", "under_review")
        .order("created_at", { ascending: false });

    if (error)
        return NextResponse.json(
            { error: "Could not load the review queue." },
            { status: 500 },
        );
    return NextResponse.json({ players: players ?? [] });
}

/** Admin review interface used by the Phase 2 dashboard and safe for manual testing now. */
export async function POST(request: Request) {
    const auth = await requireApiRole(["admin"]);
    if ("error" in auth) return auth.error;
    const parsed = reviewSchema.safeParse(await request.json());
    if (!parsed.success)
        return NextResponse.json(
            { error: "Invalid review decision." },
            { status: 422 },
        );
    const input = parsed.data;
    const { data: player } = await auth.admin
        .from("players")
        .select("id, status, kca_id")
        .eq("id", input.playerId)
        .maybeSingle();
    if (!player)
        return NextResponse.json(
            { error: "Player was not found." },
            { status: 404 },
        );
    if (
        player.status !== "under_review" &&
        !(player.status === "verified" && input.decision === "verified")
    )
        return NextResponse.json(
            { error: "Only paid applications under review can be decided." },
            { status: 409 },
        );
    let kcaId = player.kca_id;
    if (input.decision === "verified") {
        const { data, error } = await auth.admin.rpc("issue_kca_id", {
            target_player_id: player.id,
        });
        if (error || !data)
            return NextResponse.json(
                { error: "Could not issue a KCA ID." },
                { status: 500 },
            );
        kcaId = data as string;
    } else {
        const update =
            input.decision === "needs_changes"
                ? {
                      status: "needs_changes",
                      review_note:
                          input.note ??
                          "Please update your application and resubmit.",
                  }
                : {
                      status: "rejected",
                      rejection_reason:
                          input.note ?? "Application rejected by KCA.",
                  };
        const { error } = await auth.admin
            .from("players")
            .update(update)
            .eq("id", player.id);
        if (error)
            return NextResponse.json(
                { error: "Could not save the review decision." },
                { status: 500 },
            );
    }
    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "player_reviewed",
        entityType: "player",
        entityId: player.id,
        metadata: { decision: input.decision, kcaId },
    });
    return NextResponse.json({
        playerId: player.id,
        decision: input.decision,
        kcaId,
    });
}
