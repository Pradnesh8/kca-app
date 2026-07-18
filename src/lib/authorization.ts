import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import type { Role } from "@/lib/types";

export async function requireRole(allowedRoles: Role[]) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!profile || !allowedRoles.includes(profile.role as Role)) redirect("/");
  return { user, role: profile.role as Role };
}
