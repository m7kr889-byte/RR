alter table users add column if not exists last_seen timestamptz;

create table if not exists typing_status (
  user_id text not null references users(id),
  peer_id text not null references users(id),
  updated_at timestamptz not null default now(),
  primary key (user_id, peer_id)
);

create table if not exists developer_notices (
  id text primary key,
  recipient_id text not null references users(id),
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists developer_notices_recipient_idx
  on developer_notices(recipient_id, created_at desc);
