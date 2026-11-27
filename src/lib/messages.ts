import { isOnline } from "./auth";
import { sql } from "./db";
import type { Conversation, MessageRow } from "./types";

export async function listConversations(userId: string): Promise<Conversation[]> {
  const rows = await sql<{
    peer_id: string;
    peer_username: string;
    peer_display_name: string;
    last_body: string;
    last_at: string | Date;
    last_seen: string | Date | null;
  }>(
    `with pairs as (
       select
         case when sender_id = $1 then recipient_id else sender_id end as peer_id,
         body,
         created_at
       from messages
       where sender_id = $1 or recipient_id = $1
     ),
     latest as (
       select distinct on (peer_id)
         peer_id, body as last_body, created_at as last_at
       from pairs
       order by peer_id, created_at desc
     )
     select
       l.peer_id,
       u.username as peer_username,
       u.display_name as peer_display_name,
       l.last_body,
       l.last_at,
       u.last_seen
     from latest l
     join users u on u.id = l.peer_id
     order by l.last_at desc`,
    [userId],
  );

  return rows.map((r) => ({
    peerId: r.peer_id,
    peerUsername: r.peer_username,
    peerDisplayName: r.peer_display_name,
    lastBody: r.last_body,
    lastAt:
      r.last_at instanceof Date ? r.last_at.toISOString() : String(r.last_at),
    unread: 0,
    online: isOnline(r.last_seen),
  }));
}

export async function listThread(
  userId: string,
  peerId: string,
): Promise<MessageRow[]> {
  return sql<MessageRow>(
    `select
       m.id,
       m.sender_id,
       m.recipient_id,
       m.body,
       m.created_at,
       s.username as sender_username,
       s.display_name as sender_display_name,
       r.username as recipient_username,
       r.display_name as recipient_display_name
     from messages m
     join users s on s.id = m.sender_id
     join users r on r.id = m.recipient_id
     where (m.sender_id = $1 and m.recipient_id = $2)
        or (m.sender_id = $2 and m.recipient_id = $1)
     order by m.created_at asc
     limit 500`,
    [userId, peerId],
  );
}

export async function sendMessage(
  senderId: string,
  recipientId: string,
  body: string,
): Promise<MessageRow> {
  const id = crypto.randomUUID();
  const rows = await sql<MessageRow>(
    `insert into messages (id, sender_id, recipient_id, body)
     values ($1, $2, $3, $4)
     returning id, sender_id, recipient_id, body, created_at`,
    [id, senderId, recipientId, body],
  );
  return rows[0];
}
