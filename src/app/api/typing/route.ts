import { requireUser, touchPresence } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const TYPING_MS = 3000;

export async function POST(request: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;
  await touchPresence(me.id);

  let body: { peerId?: string; typing?: boolean };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const peerId = body.peerId?.trim() ?? "";
  if (!peerId || peerId === me.id) {
    return Response.json({ error: "مستلم غير صالح" }, { status: 400 });
  }

  if (body.typing === false) {
    await sql(`delete from typing_status where user_id = $1 and peer_id = $2`, [
      me.id,
      peerId,
    ]);
  } else {
    await sql(
      `insert into typing_status (user_id, peer_id, updated_at)
       values ($1, $2, now())
       on conflict (user_id, peer_id) do update set updated_at = now()`,
      [me.id, peerId],
    );
  }

  return Response.json(
    { ok: true },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function GET(request: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;

  const peerId = new URL(request.url).searchParams.get("peerId")?.trim() ?? "";
  if (!peerId) {
    return Response.json({ typing: false });
  }

  const rows = await sql<{ updated_at: string | Date }>(
    `select updated_at from typing_status
     where user_id = $1 and peer_id = $2
     limit 1`,
    [peerId, me.id],
  );
  const updated = rows[0]?.updated_at;
  if (!updated) {
    return Response.json(
      { typing: false },
      { headers: { "cache-control": "private, no-store" } },
    );
  }
  const t = updated instanceof Date ? updated.getTime() : Date.parse(String(updated));
  const typing = Number.isFinite(t) && Date.now() - t < TYPING_MS;
  return Response.json(
    { typing },
    { headers: { "cache-control": "private, no-store" } },
  );
}
