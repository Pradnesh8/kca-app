import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { addAuditEvent } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } } } };
  const paymentEntity = event.payload?.payment?.entity;
  if (!paymentEntity?.order_id) return NextResponse.json({ received: true });
  const admin = createAdminClient();
  const { data: payment } = await admin.from("payments").select("id, reference_id, status").eq("provider_order_id", paymentEntity.order_id).maybeSingle();
  if (!payment) return NextResponse.json({ received: true });

  if (event.event === "payment.captured" && payment.status !== "paid") {
    const { error } = await admin.from("payments").update({ status: "paid", provider_payment_id: paymentEntity.id ?? null }).eq("id", payment.id);
    if (error) return NextResponse.json({ error: "Payment update failed." }, { status: 500 });
    await admin.from("players").update({ status: "under_review" }).eq("id", payment.reference_id).eq("status", "payment_pending");
    await addAuditEvent(admin, { action: "payment_changed", entityType: "payment", entityId: payment.id, metadata: { status: "paid", source: "razorpay_webhook" } });
  }
  if (event.event === "payment.failed" && payment.status !== "paid") {
    await admin.from("payments").update({ status: "failed", provider_payment_id: paymentEntity.id ?? null }).eq("id", payment.id);
    await addAuditEvent(admin, { action: "payment_changed", entityType: "payment", entityId: payment.id, metadata: { status: "failed", source: "razorpay_webhook" } });
  }
  return NextResponse.json({ received: true });
}
