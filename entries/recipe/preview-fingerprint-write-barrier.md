---
name: preview-fingerprint-write-barrier
kind: recipe
summary: Preview returns a version hash over the affected rows; apply requires it and DB triggers block concurrent writes.
use_when: A destructive bulk operation spanning many tables needs a confirm step safe against drift.
tags: [concorrencia-otimista, preview, confirmacao, trigger, fingerprint, bulk]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- **Fingerprint:** `version = sha256(JSON.stringify({accountIds, accounts, asOf, snapshot}))`; the snapshot reads ~44 tables with `SELECT to_jsonb(row) ... WHERE record_owner(table, to_jsonb(row)) = ANY(owners) ORDER BY to_jsonb(row)::text`, casting NUMERIC to text so JSON never rounds, with `FOR SHARE` on shared catalogs. Same ownership function feeds fingerprint and triggers.
- **Apply (one transaction):** take exclusive `pg_advisory_xact_lock(hashtextextended('owner:'||id,0))` on both owners in sorted order; re-read and return early if status already applied (idempotent); reload the snapshot, recompute the preview and answer 409 if the submitted version is missing or differs; set a transaction-local GUC (`set_config('x.transfer','on',true)`) to bypass the barrier, move data, then reset. Preview takes shared advisory locks so it is stable against a running accept.
- **Barrier:** a BEFORE INSERT/UPDATE/DELETE row trigger on ~42 tables takes a shared advisory lock on the owner (conflicts with an in-flight transfer) and, unless the GUC is on, raises 42501 when the caller is not owner/admin/shared-writer, an UPDATE changes the owner, or a foreign key points at a row with a different owner.
- Gotchas: adding an owned table means updating three places (snapshot table list, trigger list, owner function) and misses are silent; the hash depends on JSON column order; the full snapshot is read on every preview and accept. See [[row-ownership-sql-sharing]].

## Example

```sql
-- Barrier trigger (one per owned table)
CREATE FUNCTION guard_owned_write() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_id text := COALESCE(NEW.owner_id, OLD.owner_id);
BEGIN
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('owner:' || owner_id, 0));
  IF current_setting('x.transfer', true) = 'on' THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'UPDATE' AND NEW.owner_id <> OLD.owner_id THEN
    RAISE EXCEPTION 'owner change blocked' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER item_guard BEFORE INSERT OR UPDATE OR DELETE ON item
  FOR EACH ROW EXECUTE FUNCTION guard_owned_write();
```

```ts
import { createHash } from "node:crypto";

const snapshot = async (tx: Tx, owners: string[]) => ({
	item: await tx.query(
		"SELECT to_jsonb(r) AS j FROM item r WHERE r.owner_id = ANY($1) ORDER BY to_jsonb(r)::text", [owners]),
});
const versionOf = (s: unknown) => createHash("sha256").update(JSON.stringify(s)).digest("hex");

export async function apply(db: Db, owners: string[], submitted: string) {
	return db.transaction(async tx => {
		for (const o of [...owners].sort())
			await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`owner:${o}`]);
		if (versionOf(await snapshot(tx, owners)) !== submitted) throw new HttpError(409, "stale preview");
		await tx.query("SELECT set_config('x.transfer', 'on', true)");
		await tx.query("UPDATE item SET owner_id = $1 WHERE owner_id = $2", [owners[1], owners[0]]);
		await tx.query("SELECT set_config('x.transfer', 'off', true)");
	});
}
```
