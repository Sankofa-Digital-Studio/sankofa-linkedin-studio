# Sankofa LinkedIn Studio

Private single-owner editing, graphic export, manual publishing and results tracking. The application runs on Vercel Functions and Neon Postgres. The public package contains no editorial records.

Use Node 24 or later and npm ci. Apply schema.sql to an isolated database and insert one library row with id 1. Its JSON payload contains author, tasks (nine strings) and posts (nine arrays of strings containing title, category, day, time, hook, body, question, follow-up and tags). Store the private backup separately.

Set DATABASE_URL, OWNER_EMAIL (lowercase) and OWNER_HASH in production secrets. Derive the hex hash using Node scryptSync with the password, salt studio-owner-v1 and 64 bytes. Use a unique high-entropy generated password. To revoke sessions delete all rows in sessions. Use HTTPS. Test incorrect credentials, anonymous API denial, owner sign-in, save, conflict detection and sign-out before importing additional records.
