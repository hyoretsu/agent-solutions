---
name: confirm-action-and-skeleton-rules
kind: recipe
summary: Two-click destructive confirmation, loading-before-empty rule and vertical bounds for sortable lists.
use_when: Safe destructive buttons, correct loading states and bounded drag.
tags: [confirmacao, skeleton, loading, dnd-kit, ui, tooltip, vazio]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `ConfirmActionButton`: first click opens an anchored tooltip and swaps to a confirm control, expires after 3 s; reversible actions run on the first click with a toast.
- Loading rule: skeletons mirror the final layout; check `isPending`, then error, then settled empty/not-found; never infer "empty" from `undefined` data while a request is pending.
- A shared modifier restricts dnd-kit movement to the list's vertical bounds ([[dnd-kit]]).

## Example

```ts
import { useEffect, useState, type ReactNode } from "react";

interface ConfirmActionButtonProps {
	children: ReactNode;
	confirmLabel: string;
	onConfirm: () => void;
}

/** Two-click destructive action; the confirm state expires after 3 seconds. */
export function ConfirmActionButton({ children, confirmLabel, onConfirm }: ConfirmActionButtonProps) {
	const [confirming, setConfirming] = useState(false);

	useEffect(() => {
		if (!confirming) return;
		const timeout = window.setTimeout(() => setConfirming(false), 3_000);
		return () => window.clearTimeout(timeout);
	}, [confirming]);

	function handleClick() {
		if (!confirming) {
			setConfirming(true);
			return;
		}
		setConfirming(false);
		onConfirm();
	}

	return (
		<button aria-label={confirming ? confirmLabel : undefined} onClick={handleClick} type="button">
			{confirming ? confirmLabel : children}
		</button>
	);
}

// Loading before empty:
// if (query.isPending) return <ListSkeleton />;
// if (query.isError) return <ErrorState />;
// if (query.data.length === 0) return <EmptyState />;
```
