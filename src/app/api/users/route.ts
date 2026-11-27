import { requireUser, toPublicUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await requireUser();
  if (me instanceof Response) return me;

  const rows = await sql<{
    id: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: "user" | "developer";
    banned: boolean;
    muted: boolean;
    created_at: string | Date;
  }>(
    `select * from users
     where id <> $1 and banned = false
     order by display_name asc
     limit 200`,
    [me.id],
  );

  return Response.json(
    { users: rows.map(toPublicUser) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
