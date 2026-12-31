-- One row per live participant. IDs are digests. The invitation and
-- local session token are never stored. Only the most recent pose survives.
CREATE TABLE room_members (
  room TEXT NOT NULL,
  seat INTEGER NOT NULL CHECK(seat BETWEEN 0 AND 3),
  peer TEXT NOT NULL,
  touched INTEGER NOT NULL,
  sequence INTEGER NOT NULL,
  frame TEXT NOT NULL,
  PRIMARY KEY (room, seat),
  UNIQUE (room, peer)
);
--> statement-breakpoint
CREATE INDEX room_last_seen ON room_members(touched);
--> statement-breakpoint
CREATE TABLE room_signals (
  room TEXT NOT NULL,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  touched INTEGER NOT NULL,
  signal TEXT NOT NULL,
  PRIMARY KEY (room, sender, recipient),
  FOREIGN KEY(room, sender) REFERENCES room_members(room,peer) ON DELETE CASCADE,
  FOREIGN KEY(room, recipient) REFERENCES room_members(room,peer) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX signal_last_seen ON room_signals(touched);
