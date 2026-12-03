---
name: row-ownership-sql-sharing
kind: recipe
summary: One PL/pgSQL record_owner() resolving ownership through parent foreign keys, plus row-level sharing rules.
use_when: Row-level sharing across many child tables with one ownership graph for permissions and write guards.
tags: [compartilhamento, acl, ownership, permissoes-por-linha, plpgsql, sharing]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `record_owner(entity, jsonb)` walks parent FKs for any table; a second function returns shared access (null, view or edit). App code: `resolveAccess` and `requireEditableOwner` return 404 (not 403) for rows the actor cannot see. Share rules are normalized and merged with EDIT winning over VIEW; scopes can be a resource type, entity, institution or tag.

## Example

```sql
CREATE TABLE share (id text PRIMARY KEY, owner_id text NOT NULL, recipient_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('PENDING','ACCEPTED','DECLINED','REVOKED')),
  CHECK (owner_id <> recipient_id));
CREATE UNIQUE INDEX share_active_pair ON share (owner_id, recipient_id) WHERE status IN ('PENDING','ACCEPTED');

CREATE TABLE share_rule (share_id text REFERENCES share(id), scope text NOT NULL CHECK (scope IN ('ALL','ENTITY')),
  entity_type text, entity_id text, permission text NOT NULL CHECK (permission IN ('VIEW','EDIT')),
  CHECK ((scope = 'ALL' AND entity_type IS NULL AND entity_id IS NULL)
      OR (scope = 'ENTITY' AND entity_type IS NOT NULL AND entity_id IS NOT NULL)));

-- Only ACCEPTED shares count; rules are evaluated dynamically on every call.
CREATE FUNCTION share_grants(viewer text)
RETURNS TABLE(owner_id text, scope text, entity_type text, entity_id text, can_edit boolean)
LANGUAGE sql STABLE AS $$
  SELECT s.owner_id, r.scope, r.entity_type, r.entity_id, r.permission = 'EDIT'
  FROM share s JOIN share_rule r ON r.share_id = s.id
  WHERE s.recipient_id = viewer AND s.status = 'ACCEPTED'
$$;

-- Root entity matched on a row image (jsonb), so it also authorizes INSERTs.
-- Returns NULL (no access), false (view) or true (edit).
CREATE FUNCTION account_grant(viewer text, account jsonb) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT bool_or(g.can_edit) FROM share_grants(viewer) g
  WHERE g.owner_id = account->>'userId'
    AND (g.scope = 'ALL' OR (g.scope = 'ENTITY' AND g.entity_type = 'ACCOUNT' AND g.entity_id = account->>'id'))
$$;

-- One ownership graph: walk parent FKs until the root row yields the owner.
CREATE FUNCTION record_owner(entity text, row_image jsonb) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE entity
    WHEN 'ACCOUNT' THEN row_image->>'userId'
    WHEN 'TRANSACTION' THEN (SELECT a."userId" FROM account a WHERE a.id = row_image->>'accountId')
  END
$$;
-- App side: unseen rows return 404 (not 403); EDIT wins over VIEW when rules merge.
```
