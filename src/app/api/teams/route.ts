import { NextResponse } from "next/server";
import { addAuditEvent, requireApiUser } from "@/lib/api-auth";
import { teamCreationSchema } from "@/lib/validation";

export async function POST(request: Request) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const parsed = teamCreationSchema.safeParse(await request.json());
    if (!parsed.success) {
        return NextResponse.json(
            {
                error:
                    parsed.error.issues[0]?.message ?? "Invalid team details.",
            },
            { status: 422 },
        );
    }
    const input = parsed.data;

    // Check if user is a verified player
    const { data: player } = await auth.admin
        .from("players")
        .select("id, status")
        .eq("user_id", auth.user.id)
        .maybeSingle();
    if (!player || player.status !== "verified") {
        return NextResponse.json(
            { error: "Only verified players can create teams." },
            { status: 403 },
        );
    }

    // Check for duplicate active teams
    const { data: existingTeam } = await auth.admin
        .from("teams")
        .select("id")
        .eq("captain_player_id", player.id)
        .in("status", ["under_review", "active"])
        .maybeSingle();
    if (existingTeam) {
        return NextResponse.json(
            { error: "You already have an active team application." },
            { status: 409 },
        );
    }

    // Verify payment was completed
    const { data: payment } = await auth.admin
        .from("payments")
        .select("id, status")
        .eq("user_id", auth.user.id)
        .eq("purpose", "team_registration")
        .eq("reference_id", player.id)
        .in("status", ["paid", "offline_pending"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (!payment) {
        return NextResponse.json(
            {
                error: "Complete payment for team registration before creating the team.",
            },
            { status: 422 },
        );
    }

    // Create the team in under_review status
    const { data: team, error } = await auth.admin
        .from("teams")
        .insert({
            captain_player_id: player.id,
            name: input.name,
            city: input.city,
            contact_person: input.contactPerson,
            logo_path: input.logoPath || null,
            status: "under_review",
        })
        .select("id, name, status")
        .single();

    if (error || !team) {
        console.error("Team creation failed", error);
        return NextResponse.json(
            { error: "Could not create your team. Please try again." },
            { status: 500 },
        );
    }

    // Automatically add captain as active member
    const { error: memberError } = await auth.admin
        .from("team_memberships")
        .insert({
            team_id: team.id,
            player_id: player.id,
            status: "active",
            invited_at: new Date().toISOString(),
            accepted_at: new Date().toISOString(),
        });

    if (memberError) {
        console.error("Failed to add captain as team member", memberError);
        // Team is created but member record failed; this is a data consistency issue
    }

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "team_created",
        entityType: "team",
        entityId: team.id,
        metadata: { teamName: team.name, city: input.city },
    });

    return NextResponse.json({
        team: {
            id: team.id,
            name: team.name,
            status: team.status,
        },
    });
}
