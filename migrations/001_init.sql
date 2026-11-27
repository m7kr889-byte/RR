create table if not exists users (
  id text primary key,
  username text not null unique,
  display_name text not null,
  password_hash text not null,
  role text not null default 'user' check (role in ('user', 'developer')),
  banned boolean not null default false,
  muted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  sender_id text not null references users(id),
  recipient_id text not null references users(id),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_sender_idx on messages(sender_id, created_at desc);
create index if not exists messages_recipient_idx on messages(recipient_id, created_at desc);
create index if not exists messages_pair_idx on messages(sender_id, recipient_id, created_at desc);
