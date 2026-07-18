import { NextResponse } from "next/server";
import { addAuditEvent, requireApiUser } from "@/lib/api-auth";
import { documentMetadataSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const parsed = documentMetadataSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid document information." }, { status: 422 });
  const input = parsed.data;
  if (!input.storagePath.startsWith(`${auth.user.id}/`)) return NextResponse.json({ error: "Invalid document path." }, { status: 403 });

  const { data: player } = await auth.admin.from("players").select("id, status").eq("user_id", auth.user.id).maybeSingle();
  if (!player || ["verified", "under_review", "rejected"].includes(player.status)) {
    return NextResponse.json({ error: "This application is not accepting documents." }, { status: 409 });
  }
  const { data: object } = await auth.admin.storage.from("player-documents").list(auth.user.id, { search: input.storagePath.slice(auth.user.id.length + 1) });
  if (!object?.some((file) => `${auth.user.id}/${file.name}` === input.storagePath)) {
    return NextResponse.json({ error: "The uploaded file could not be found." }, { status: 422 });
  }
  const { data: document, error } = await auth.admin.from("player_documents").insert({
    player_id: player.id,
    storage_path: input.storagePath,
    document_type: input.documentType,
    last_four: input.lastFour || null,
  }).select("id, document_type, uploaded_at, last_four").single();
  if (error || !document) return NextResponse.json({ error: "Could not record your document." }, { status: 500 });
  await addAuditEvent(auth.admin, { actorId: auth.user.id, action: "player_document_uploaded", entityType: "player_document", entityId: document.id, metadata: { documentType: input.documentType } });
  return NextResponse.json({ document });
}
