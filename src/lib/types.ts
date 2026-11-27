export type UserRole = "user" | "developer";

export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  banned: boolean;
  muted: boolean;
  createdAt: string;
};

export type MessageRow = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  sender_username?: string;
  sender_display_name?: string;
  recipient_username?: string;
  recipient_display_name?: string;
};

export type Conversation = {
  peerId: string;
  peerUsername: string;
  peerDisplayName: string;
  lastBody: string;
  lastAt: string;
  unread: number;
};
