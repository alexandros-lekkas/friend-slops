# Keeping the Hungry Totem room alive

Use the existing production Worker `hungry-totem` and its custom domain. Retain the current production configuration, migration history, scheduled trigger, asset routing and rate limit namespaces. Keep the existing SQLite Durable Object class `Logs` and binding `LOGS`. Recreating its namespace would lose the shared records.

| Purpose | Existing names to verify |
| --- | --- |
| Static files | `ASSETS` |
| Request limits | `EACH`, `ALL`, `READ`, `ICE_EACH`, `ICE_ALL` |
| Optional limits override | `LIMITS` |
| Private log access | `LOG_KEY` |
| Relay credentials and monitoring | `CF_ACCOUNT_ID`, `TURN_KEY_ID`, `TURN_KEY_SECRET`, `TURN_WATCH_TOKEN`, `TURN_DELETE_TOKEN` |

Verify names in the existing production environment. Keep all values there. Keep the Worker routes for rooms, logs, relay credentials and media intact.

## Manual preparation for either direction

1. After checks, make separate writable staging copies of the complete candidate and previous release outputs. Use the actual previous artifact, including its lazy chunks. Keep the originals unchanged.
2. Run `node deploy/keep.mjs --both candidate rollback` on those copies. This local step copies missing hashed assets into each folder and records them in each `kept.json`. It leaves both entry pages and worker scripts intact. A push never runs it.
3. Check both folders offline. Each must still load its own entry page and the other version’s lazy files. Check a running host reload and an old invitation on a test origin. Keep the prepared rollback folder available through the move.
4. Only the release owner switches traffic. For a rollback use the prepared rollback artifact so tabs already on Friend Slops can still fetch their files. Retain the production bindings in either direction.
