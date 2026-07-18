import { NextResponse } from "next/server";
import {
    addAuditEvent,
    getRegistrationFeePaise,
    requireApiUser,
} from "@/lib/api-auth";

export async function POST() {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;
    const { data: player } = await auth.admin
        .from("players")
        .select("id, status")
        .eq("user_id", auth.user.id)
        .maybeSingle();
    if (!player)
        return NextResponse.json(
            { error: "Save your registration details first." },
            { status: 422 },
        );
    if (["verified", "under_review", "rejected"].includes(player.status)) {
        return NextResponse.json(
            { error: "This application cannot be submitted again." },
            { status: 409 },
        );
    }
    const { count } = await auth.admin
        .from("player_documents")
        .select("id", { count: "exact", head: true })
        .eq("player_id", player.id)
        .is("purged_at", null);
    if (!count)
        return NextResponse.json(
            {
                error: "Upload a residence or identity proof before continuing.",
            },
            { status: 422 },
        );

    const { error } = await auth.admin
        .from("players")
        .update({ status: "under_review" })
        .eq("id", player.id);
    if (error)
        return NextResponse.json(
            { error: "Could not submit your registration." },
            { status: 500 },
        );
    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "player_submitted",
        entityType: "player",
        entityId: player.id,
    });
    return NextResponse.json({ playerId: player.id, success: true });
}
