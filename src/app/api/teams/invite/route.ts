import { NextResponse } from "next/server";
import { addAuditEvent, requireApiUser } from "@/lib/api-auth";
import { teamInvitationSchema } from "@/lib/validation";

export async function GET(request: Request) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("search")?.trim();

    if (!query || query.length < 2) {
        return NextResponse.json(
            { error: "Search query must be at least 2 characters." },
            { status: 422 },
        );
    }

    // Get captain's player ID to know which team
    const { data: captainPlayer } = await auth.admin
        .from("players")
        .select("id")
        .eq("user_id", auth.user.id)
        .maybeSingle();
    if (!captainPlayer) {
        return NextResponse.json(
            { error: "You must be a verified player." },
            { status: 403 },
        );
    }

    // Get captain's active team to exclude current members
    const { data: team } = await auth.admin
        .from("teams")
        .select("id")
        .eq("captain_player_id", captainPlayer.id)
        .in("status", ["under_review", "active"])
        .maybeSingle();

    // Search verified players by name or KCA ID
    const searchPattern = `%${query}%`;
    let dbQuery = auth.admin
        .from("players")
        .select("id, kca_id, first_name, last_name, primary_category")
        .eq("status", "verified")
        .or(
            `first_name.ilike.${searchPattern},last_name.ilike.${searchPattern},kca_id.ilike.${searchPattern}`,
        )
        .limit(20);

    const { data: players, error } = await dbQuery;

    if (error) {
        console.error("Player search failed", error);
        return NextResponse.json(
            { error: "Could not search for players." },
            { status: 500 },
        );
    }

    // If captain has a team, exclude current members
    let filteredPlayers = players || [];
    if (team) {
        const { data: memberIds } = await auth.admin
            .from("team_memberships")
            .select("player_id")
            .eq("team_id", team.id)
            .in("status", ["active", "invited"]);

        const excludedIds = new Set(
            memberIds?.map((m: any) => m.player_id) || [],
        );
        excludedIds.add(captainPlayer.id); // Can't invite yourself
        filteredPlayers = filteredPlayers.filter(
            (p: any) => !excludedIds.has(p.id),
        );
    }

    return NextResponse.json({ players: filteredPlayers });
}

export async function POST(request: Request) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const parsed = teamInvitationSchema.safeParse(await request.json());
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Invalid invitation request." },
            { status: 422 },
        );
    }
    const { playerId } = parsed.data;

    // Get captain's player ID
    const { data: captainPlayer } = await auth.admin
        .from("players")
        .select("id")
        .eq("user_id", auth.user.id)
        .maybeSingle();
    if (!captainPlayer) {
        return NextResponse.json(
            { error: "You must be a verified player." },
            { status: 403 },
        );
    }

    // Get captain's active team
    const { data: team } = await auth.admin
        .from("teams")
        .select("id, status")
        .eq("captain_player_id", captainPlayer.id)
        .in("status", ["under_review", "active"])
        .maybeSingle();
    if (!team) {
        return NextResponse.json(
            { error: "You must create a team first." },
            { status: 409 },
        );
    }

    // Check target player is verified
    const { data: targetPlayer } = await auth.admin
        .from("players")
        .select("id, status")
        .eq("id", playerId)
        .maybeSingle();
    if (!targetPlayer || targetPlayer.status !== "verified") {
        return NextResponse.json(
            { error: "Player is not verified or does not exist." },
            { status: 404 },
        );
    }

    // Check target player doesn't already have an active team membership
    const { data: existingMembership } = await auth.admin
        .from("team_memberships")
        .select("id, team_id")
        .eq("player_id", playerId)
        .eq("status", "active")
        .maybeSingle();
    if (existingMembership) {
        return NextResponse.json(
            { error: "Player is already a member of another active team." },
            { status: 409 },
        );
    }

    // Check team roster size (max 25)
    const { count: memberCount } = await auth.admin
        .from("team_memberships")
        .select("id", { count: "exact", head: true })
        .eq("team_id", team.id)
        .eq("status", "active");
    if (memberCount && memberCount >= 25) {
        return NextResponse.json(
            { error: "Team roster is full (max 25 members)." },
            { status: 409 },
        );
    }

    // Check for duplicate invitation (pending or accepted)
    const { data: existingInvite } = await auth.admin
        .from("team_memberships")
        .select("id, status")
        .eq("team_id", team.id)
        .eq("player_id", playerId)
        .in("status", ["invited", "active"])
        .maybeSingle();
    if (existingInvite) {
        return NextResponse.json(
            { error: "Player is already invited or part of this team." },
            { status: 409 },
        );
    }

    // Get invitation expiry days from settings
    const { data: settings } = await auth.admin
        .from("site_settings")
        .select("value")
        .eq("key", "team_invitation_expiry_days")
        .maybeSingle();
    const expiryDays = settings?.value ? parseInt(settings.value, 10) : 7;

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiryDays);

    // Create invitation
    const { data: invitation, error } = await auth.admin
        .from("team_memberships")
        .insert({
            team_id: team.id,
            player_id: playerId,
            status: "invited",
            invited_at: new Date().toISOString(),
            expires_at: expiresAt.toISOString(),
        })
        .select("id")
        .single();

    if (error || !invitation) {
        console.error("Failed to create invitation", error);
        return NextResponse.json(
            { error: "Could not send invitation. Please try again." },
            { status: 500 },
        );
    }

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "team_member_invited",
        entityType: "team_membership",
        entityId: invitation.id,
        metadata: { teamId: team.id, playerId, expiryDays },
    });

    return NextResponse.json({ success: true, invitationId: invitation.id });
}
