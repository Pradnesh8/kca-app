import { NextResponse } from "next/server";
import { addAuditEvent, requireApiRole } from "@/lib/api-auth";
import { z } from "zod";

const offlinePaymentSchema = z.object({
  playerId: z.string().uuid(),
  reference: z.string().trim().min(3).max(100),
  amountPaise: z.number().int().positive(),
  receiptNote: z.string().trim().max(500).optional(),
});

/** Admin-only fallback for cash or bank transfer reconciliation. */
export async function POST(request: Request) {
  const auth = await requireApiRole(["admin"]);
  if ("error" in auth) return auth.error;
  const parsed = offlinePaymentSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid offline payment details." }, { status: 422 });
  const input = parsed.data;
  const { data: player } = await auth.admin.from("players").select("id, user_id").eq("id", input.playerId).maybeSingle();
  if (!player) return NextResponse.json({ error: "Player was not found." }, { status: 404 });
  const { data: payment, error } = await auth.admin.from("payments").insert({
    user_id: player.user_id,
    purpose: "player_registration",
    reference_id: player.id,
    amount_paise: input.amountPaise,
    status: "paid",
    provider: "offline",
    offline_reference: input.reference,
  }).select("id").single();
  if (error || !payment) return NextResponse.json({ error: "Could not record the payment." }, { status: 500 });
  await auth.admin.from("players").update({ status: "under_review" }).eq("id", player.id).in("status", ["draft", "submitted", "payment_pending", "needs_changes"]);
  await addAuditEvent(auth.admin, { actorId: auth.user.id, action: "payment_changed", entityType: "payment", entityId: payment.id, metadata: { status: "paid", provider: "offline", receiptNote: input.receiptNote ?? null } });
  return NextResponse.json({ paymentId: payment.id });
}
