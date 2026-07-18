import { NextResponse } from "next/server";
import {
    addAuditEvent,
    getRegistrationFeePaise,
    requireApiUser,
} from "@/lib/api-auth";

export async function POST() {
    const auth = await requireApiUser();
    if ("error" in auth) return auth.error;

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

    // Check if player already has an active team
    const { data: existingTeam } = await auth.admin
        .from("teams")
        .select("id")
        .eq("captain_player_id", player.id)
        .in("status", ["under_review", "active"])
        .maybeSingle();
    if (existingTeam) {
        return NextResponse.json(
            {
                error: "You already have an active team. A player can only captain one team.",
            },
            { status: 409 },
        );
    }

    // Get team registration fee from settings
    const { data: settings } = await auth.admin
        .from("site_settings")
        .select("value")
        .eq("key", "team_registration_fee_paise")
        .maybeSingle();
    const feePaise = settings?.value ? parseInt(settings.value, 10) : 100000; // Default 1000 INR

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
        return NextResponse.json(
            {
                error: "Team registration payments are not configured. Please contact KCA.",
            },
            { status: 503 },
        );
    }

    const receipt = `kca-team-${player.id.slice(0, 8)}-${Date.now()}`;
    const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        },
        body: JSON.stringify({
            amount: feePaise,
            currency: "INR",
            receipt,
            notes: { player_id: player.id, purpose: "team_registration" },
        }),
    });

    const responseText = await response.text();
    if (!response.ok) {
        console.error(
            "Razorpay order creation failed",
            response.status,
            responseText,
        );
        let description =
            "Could not start Razorpay checkout. Please try again.";
        try {
            const payload = JSON.parse(responseText) as {
                error?: { description?: string };
            };
            description = payload.error?.description ?? description;
        } catch {
            // Fall back to the generic message.
        }
        return NextResponse.json({ error: description }, { status: 502 });
    }

    const order = JSON.parse(responseText) as { id: string };
    const { data: payment, error } = await auth.admin
        .from("payments")
        .insert({
            user_id: auth.user.id,
            purpose: "team_registration",
            reference_id: player.id,
            amount_paise: feePaise,
            status: "pending",
            provider_order_id: order.id,
        })
        .select("id")
        .single();

    if (error || !payment) {
        return NextResponse.json(
            { error: "Could not create a payment record." },
            { status: 500 },
        );
    }

    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "payment_order_created",
        entityType: "payment",
        entityId: payment.id,
        metadata: { purpose: "team_registration", amountPaise: feePaise },
    });

    return NextResponse.json({
        orderId: order.id,
        amountPaise: feePaise,
        keyId,
    });
}
