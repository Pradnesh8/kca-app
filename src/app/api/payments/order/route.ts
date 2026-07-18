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
    if (!player || player.status !== "payment_pending")
        return NextResponse.json(
            { error: "Your registration is not ready for payment." },
            { status: 409 },
        );

    const { data: openPayment } = await auth.admin
        .from("payments")
        .select("id, provider_order_id, amount_paise")
        .eq("user_id", auth.user.id)
        .eq("purpose", "player_registration")
        .eq("reference_id", player.id)
        .in("status", ["created", "pending"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (openPayment?.provider_order_id) {
        return NextResponse.json({
            orderId: openPayment.provider_order_id,
            amountPaise: openPayment.amount_paise,
            keyId: process.env.RAZORPAY_KEY_ID,
        });
    }
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret)
        return NextResponse.json(
            {
                error: "Online payments are not configured. Please contact KCA for an offline payment.",
            },
            { status: 503 },
        );

    const amountPaise = getRegistrationFeePaise();
    const receipt = `kca-reg-${player.id.slice(0, 8)}-${Date.now()}`;
    const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        },
        body: JSON.stringify({
            amount: amountPaise,
            currency: "INR",
            receipt,
            notes: { player_id: player.id, purpose: "player_registration" },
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
    const { data: payment, error } = openPayment
        ? await auth.admin
              .from("payments")
              .update({ provider_order_id: order.id, status: "pending" })
              .eq("id", openPayment.id)
              .select("id")
              .single()
        : await auth.admin
              .from("payments")
              .insert({
                  user_id: auth.user.id,
                  purpose: "player_registration",
                  reference_id: player.id,
                  amount_paise: amountPaise,
                  status: "pending",
                  provider_order_id: order.id,
              })
              .select("id")
              .single();
    if (error || !payment)
        return NextResponse.json(
            { error: "Could not create a payment record." },
            { status: 500 },
        );
    await addAuditEvent(auth.admin, {
        actorId: auth.user.id,
        action: "payment_order_created",
        entityType: "payment",
        entityId: payment.id,
        metadata: { purpose: "player_registration", amountPaise },
    });
    return NextResponse.json({ orderId: order.id, amountPaise, keyId });
}
