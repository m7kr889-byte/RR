import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";
import type { PublicUser, UserRole } from "./types";

const SESSION_COOKIE = "rr_session";
const SESSION_DAYS = 30;
export const ONLINE_MS = 45_000;

type DbUser = {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  role: UserRole;
  banned: boolean;
  muted: boolean;
  last_seen?: string | Date | null;
  created_at: string | Date;
};

function sessionSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    "rr-local-dev-session-secret-not-for-production"
  );
}

/** Developer login password: set RR_DEV_PASSWORD in published secrets. */
export function developerPassword(): string {
  return process.env.RR_DEV_PASSWORD?.trim() || "i love you R";
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 64);
  const prev = Buffer.from(hash, "hex");
  if (prev.length !== next.length) return false;
  return timingSafeEqual(prev, next);
}

function signPayload(payload: string): string {
  const sig = createHash("sha256")
    .update(`${payload}.${sessionSecret()}`)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySigned(token: string): { userId: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expRaw, sig] = parts;
  const payload = `${userId}.${expRaw}`;
  const expected = createHash("sha256")
    .update(`${payload}.${sessionSecret()}`)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || Date.now() > exp) return null;
  return { userId, exp };
}

function toIso(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

export function isOnline(lastSeen: string | Date | null | undefined): boolean {
  const iso = toIso(lastSeen);
  if (!iso) return false;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return false;
  return Date.now() - t < ONLINE_MS;
}

export function toPublicUser(row: DbUser): PublicUser {
  const lastSeen = toIso(row.last_seen);
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    banned: row.banned,
    muted: row.muted,
    online: isOnline(row.last_seen),
    lastSeen,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

let developerSynced = false;

export async function ensureDeveloperAccount(): Promise<void> {
  const existing = await sql<DbUser>(
    "select * from users where username = $1 limit 1",
    ["developer"],
  );
  const password = developerPassword();
  if (!existing[0]) {
    await sql(
      `insert into users (id, username, display_name, password_hash, role)
       values ($1, $2, $3, $4, $5)`,
      [crypto.randomUUID(), "developer", "RR", hashPassword(password), "developer"],
    );
    developerSynced = true;
    return;
  }
  if (!developerSynced) {
    await sql(
      `update users set display_name = $2, password_hash = $3 where id = $1`,
      [existing[0].id, "RR", hashPassword(password)],
    );
    developerSynced = true;
  }
}

export async function createSessionCookie(userId: string): Promise<void> {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const token = signPayload(`${userId}.${exp}`);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(exp),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<PublicUser | null> {
  await ensureDeveloperAccount();
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const parsed = verifySigned(token);
  if (!parsed) return null;
  const rows = await sql<DbUser>("select * from users where id = $1 limit 1", [
    parsed.userId,
  ]);
  const user = rows[0];
  if (!user || user.banned) return null;
  return toPublicUser(user);
}

export async function requireUser(): Promise<PublicUser | Response> {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "يلزم تسجيل الدخول" }, { status: 401 });
  }
  return user;
}

export async function requireDeveloper(): Promise<PublicUser | Response> {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.role !== "developer") {
    return Response.json({ error: "صلاحية المطوّر فقط" }, { status: 403 });
  }
  return user;
}

export async function findUserByUsername(
  username: string,
): Promise<DbUser | null> {
  const rows = await sql<DbUser>(
    "select * from users where lower(username) = lower($1) limit 1",
    [username.trim()],
  );
  return rows[0] ?? null;
}

export async function touchPresence(userId: string): Promise<void> {
  await sql(`update users set last_seen = now() where id = $1`, [userId]);
}
