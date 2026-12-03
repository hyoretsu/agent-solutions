---
name: permix
kind: library
summary: Permix, typed permission/RBAC checks shared between backend and frontend.
use_when: Role-based authorization with resource/action checks.
tags: [permissions, rbac, roles, authorization, permix, acl]
status: seen-in-use
checked: 2026-12-01
source: https://permix.letstri.dev
---
Pattern: one `PermissionSchema` (resource -> actions) and a `createPermissions(role)` function that calls `permix.setup` with a role matrix; module guards then call `check(resource, action)`. Company/tenant scoping is enforced by the guards, not by the matrix.

## Example

```ts
import { createPermix, type PermixDefinition } from "permix";

export const roles = ["admin", "manager", "viewer"] as const;
export type Role = (typeof roles)[number];

export interface PermissionSchema extends PermixDefinition {
	orders: { action: "read" | "create" | "updateStatus" };
	staff: { action: "read" | "invite" | "remove" };
}

export function createPermissions(role: Role) {
	const permix = createPermix<PermissionSchema>();
	const isAdmin = role === "admin";
	const mgmt = isAdmin || role === "manager";

	permix.setup({
		orders: { create: mgmt, read: true, updateStatus: mgmt },
		staff: { invite: isAdmin, read: mgmt, remove: isAdmin },
	});
	return permix;
}

// In a guard:
// const permix = createPermissions(scope.role);
// if (!permix.check("staff", "invite")) throw new Error("FORBIDDEN");
```
