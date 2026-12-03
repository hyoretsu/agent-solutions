---
name: tiptap
kind: library
summary: TipTap v3 rich-text editor (StarterKit, Underline, Placeholder, TextAlign).
use_when: Rich-text editing in React with a custom toolbar.
tags: [tiptap, editor, rich-text, wysiwyg]
status: seen-in-use
checked: 2026-12-01
source: https://tiptap.dev/docs
---
- `useEditor` + `EditorContent`, `useEditorState` for toolbar active marks (bold, italic, underline, heading, lists); value in/out as HTML (`value`, `onChange(html)`), `editable` and `placeholder` props. Packages `@tiptap/react`, `starter-kit`, `extension-underline`, `extension-placeholder`, `extension-text-align` (^3.30).
- Gotchas: toolbar buttons use `onMouseDown` + `preventDefault` so clicking does not steal focus and lose the selection; add a background to active state because color alone is too subtle on short labels. In v3 `useEditor` does not re-render per transaction, so toolbar state needs `useEditorState`. Set `immediatelyRender: false` for SSR (Next) to avoid hydration errors. Sync external `value` with `setContent(value, { emitUpdate: false })` only when it differs from `getHTML()`.

## Example

```tsx
import { useEffect } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";

export function RichText({ value, onChange, placeholder = "" }: { value: string; onChange: (html: string) => void; placeholder?: string }) {
	const editor = useEditor({
		extensions: [StarterKit, Underline, Placeholder.configure({ placeholder })],
		content: value,
		immediatelyRender: false,
		onUpdate: ({ editor }) => onChange(editor.getHTML()),
	});
	const marks = useEditorState({
		editor,
		selector: ({ editor }) => ({ bold: editor?.isActive("bold") ?? false, underline: editor?.isActive("underline") ?? false }),
	}) ?? { bold: false, underline: false };

	useEffect(() => {
		if (editor && editor.getHTML() !== value) editor.commands.setContent(value || "", { emitUpdate: false });
	}, [editor, value]);

	if (!editor) return null;
	return (
		<div>
			<button type="button" aria-pressed={marks.bold} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
			<button type="button" aria-pressed={marks.underline} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleUnderline().run()}>U</button>
			<EditorContent editor={editor} />
		</div>
	);
}
```
