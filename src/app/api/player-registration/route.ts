import { NextResponse } from "next/server";
import { requireApiUser, addAuditEvent } from "@/lib/api-auth";
import { playerRegistrationSchema } from "@/lib/validation";

export async function POST(request: Request) {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

    const parsed = playerRegistrationSchema.safeParse(await request.json());
    if (!parsed.success)
        return NextResponse.json(
            {
                error:
                    parsed.error.issues[0]?.message ??
                    "Invalid registration details.",
            },
            { status: 422 },
        );
    const input = parsed.data;
    const mobile = auth.user.phone;
    if (!mobile)
        return NextResponse.json(
            { error: "Your signed-in account has no mobile number." },
            { status: 422 },
        );

    await auth.admin
        .from("profiles")
        .upsert(
            {
                id: auth.user.id,
                mobile,
                display_name: `${input.firstName} ${input.lastName}`,
            },
            { onConflict: "id" },
        );
    const { data: existing, error: existingError } = await auth.admin
        .from("players")
        .select("id, status")
        .eq("user_id", auth.user.id)
        .maybeSingle();
    if (existingError) {
        const message = existingError.message?.toLowerCase() ?? "";
        if (
            message.includes("relation") &&
            message.includes("does not exist")
        ) {
            return NextResponse.json(
                {
                    error: "The player registration tables are not available yet. Please apply the Supabase migrations in supabase/migrations/0001_initial_schema.sql and supabase/migrations/0002_phase_2_player_registry.sql.",
                },
                { status: 500 },
            );
        }
        return NextResponse.json(
            {
                error: `Could not load your registration: ${existingError.message}`,
            },
            { status: 500 },
        );
    }
    if (
        existing?.status === "verified" ||
        existing?.status === "under_review" ||
        existing?.status === "rejected"
    ) {
        return NextResponse.json(
            {
                error: "This application can no longer be edited. Contact KCA if you need help.",
            },
            { status: 409 },
        );
    }

    const record = {
        user_id: auth.user.id,
        first_name: input.firstName,
        last_name: input.lastName,
        date_of_birth: input.dateOfBirth,
        email: input.email || null,
        shirt_size: input.shirtSize || null,
        category: input.category,
        consent_at: new Date().toISOString(),
        status:
            existing?.status === "needs_changes" ? "needs_changes" : "draft",
    };
    const { data: player, error } = existing
        ? await auth.admin
              .from("players")
              .update(record)
              .eq("id", existing.id)
              .select("id, status")
              .single()
        : await auth.admin
              .from("players")
              .insert(record)
              .select("id, status")
              .single();
    if (error || !player)
        return NextResponse.json(
            { error: "Could not save your registration." },
            { status: 500 },
        );

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "player_draft_saved",
        entityType: "player",
        entityId: player.id,
    });
    return NextResponse.json({ player });
}
