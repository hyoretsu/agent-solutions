---
name: hyoretsu-react-components
kind: library
summary: "@hyoretsu/react-components: small visual React components (Button, Input, Modal, layout, SVG effects)."
use_when: Need a simple generic component or decorative effect (glowing blur, sonar, text ring, svg gradient) in a personal project.
tags: [react, components, ui, modal, button, input, glow, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/react-components
---
Components: Button, GenericLayout, GlowingBlur, Input, Link, Modal, OpacityFilter, Sonar, SvgGradient, TextRing. Product apps with their own design system (e.g. a product's own `ui` component folder) should reuse that system instead.

## Example

```tsx
import { Sonar } from "@hyoretsu/react-components";

// Pulsing ring around any single child element.
export function StatusDot() {
	return (
		<Sonar color="#22c55e" duration={1.5} size={12}>
			<span style={{ display: "block", width: 12, height: 12, borderRadius: "50%", background: "#22c55e" }} />
		</Sonar>
	);
}
```
