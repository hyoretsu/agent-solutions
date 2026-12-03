---
name: dnd-kit
kind: library
summary: dnd-kit, accessible drag-and-drop and sortable lists for React.
use_when: Reorder lists/cards with drag handles, keyboard support and animated sorting.
tags: [drag, drop, sortable, reorder, dnd, react, lista, arrastar]
status: seen-in-use
checked: 2026-12-01
source: https://dndkit.com
---
`@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`. Convention: sortable lists use `DndContext` + `SortableContext`, a visible drag handle as the only activator, pointer and keyboard sensors, a shared vertical-bounds modifier (below), and persist normalized `sortOrder` on drag end (native HTML `draggable` is not used). See [[confirm-action-and-skeleton-rules]].

## Example

```ts
import { DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, type Modifier } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";

// Lock movement to the list's vertical bounds: no horizontal drift, no scrolling past the list.
export const restrictToVerticalListBounds: Modifier = ({ containerNodeRect, draggingNodeRect, transform }) => {
	const next = { ...transform, x: 0 };
	if (!containerNodeRect || !draggingNodeRect) return next;
	const minY = containerNodeRect.top - draggingNodeRect.top;
	const maxY = containerNodeRect.bottom - draggingNodeRect.bottom;
	return { ...next, y: Math.min(maxY, Math.max(minY, transform.y)) };
};

export function SortableList({ items, onReorder }: { items: { id: string }[]; onReorder: (ids: string[]) => void }) {
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
	);

	function handleDragEnd({ active, over }: DragEndEvent) {
		if (!over || active.id === over.id) return;
		const from = items.findIndex(item => item.id === active.id);
		const to = items.findIndex(item => item.id === over.id);
		onReorder(arrayMove(items, from, to).map(item => item.id));
	}

	return (
		<DndContext modifiers={[restrictToVerticalListBounds]} onDragEnd={handleDragEnd} sensors={sensors}>
			<SortableContext items={items.map(item => item.id)} strategy={verticalListSortingStrategy}>
				{/* render one useSortable() row per item, with a drag handle bound to its listeners */}
			</SortableContext>
		</DndContext>
	);
}
```
