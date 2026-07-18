import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import type { Role } from "@/lib/types";

export async function requireApiUser() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { error: NextResponse.json({ error: "Supabase is not configured." }, { status: 503 }) } as const;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { error: NextResponse.json({ error: "Sign in is required." }, { status: 401 }) } as const;
  try {
    return { user, admin: createAdminClient() } as const;
  } catch {
    return { error: NextResponse.json({ error: "Server configuration is incomplete." }, { status: 503 }) } as const;
  }
}

export async function requireApiRole(allowedRoles: Role[]) {
  const result = await requireApiUser();
  if ("error" in result) return result;
  const { data: profile } = await result.admin.from("profiles").select("role").eq("id", result.user.id).maybeSingle();
  if (!profile || !allowedRoles.includes(profile.role as Role)) {
    return { error: NextResponse.json({ error: "You do not have permission for this action." }, { status: 403 }) } as const;
  }
  return { ...result, role: profile.role as Role } as const;
}

export async function addAuditEvent(
  admin: ReturnType<typeof createAdminClient>,
  event: { actorId?: string | null; action: string; entityType: string; entityId?: string | null; metadata?: Record<string, unknown> },
) {
  await admin.from("audit_events").insert({
    actor_id: event.actorId ?? null,
    action: event.action,
    entity_type: event.entityType,
    entity_id: event.entityId ?? null,
    metadata: event.metadata ?? {},
  });
}

export function getRegistrationFeePaise() {
  const raw = Number(process.env.REGISTRATION_FEE_PAISE ?? "50000");
  return Number.isInteger(raw) && raw > 0 ? raw : 50000;
}

export function formatRupees(amountPaise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amountPaise / 100);
}
