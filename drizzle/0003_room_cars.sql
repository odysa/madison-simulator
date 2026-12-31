-- The reservation belongs to the seat. Leaving or expiring the seat frees it.
ALTER TABLE room_members ADD COLUMN car TEXT;
