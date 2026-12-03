---
name: hyoretsu-rn-components
kind: library
summary: "Shared React Native components for the user's mobile projects: already in the existing @hyoretsu/rn-components."
use_when: Starting a React Native screen/component and wanting the shared pieces first.
tags: [react-native, rn, expo, mobile, components, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/rn-components
---
- v1.2.0, tsup ESM+CJS, no README. Deps `react ^18.2`, `react-native ^0.72`; peers `expo-av`, `expo-splash-screen`, `react-native-safe-area-context ^4.6`. Plain `StyleSheet`, no styling library.
- `BetterStatusBar({ backgroundColor, ...StatusBarProps })`: a View with the top safe-area inset height and that background, plus a translucent `StatusBar` (needs a `SafeAreaProvider`). `<BetterStatusBar backgroundColor="#fff" barStyle="dark-content" />`.
- `Pressable({ touchFeedback = true })`: wraps children in `Animated.View`, fades opacity to 0.5 (100 ms) on press-in and back (200 ms). Gotcha: it overrides user `onPressIn`/`onPressOut` and recreates `Animated.Value` each render (no `useRef`).
- `VideoSplash({ video: url, children, hang?, state? })`: calls `SplashScreen.preventAutoHideAsync()` at module load, shows a looping full-screen `expo-av` Video until it ends, then reveals children; with `hang` you control hiding via the `state` tuple.

## Example

```tsx
import { Animated, Pressable as RNPressable, type PressableProps } from "react-native";
import { useRef } from "react";

// Pressable that fades to 50% opacity on press-in (100 ms) and back (200 ms).
export function FadePressable({ children, ...rest }: PressableProps) {
	const opacity = useRef(new Animated.Value(1)).current;
	const to = (toValue: number, duration: number) => () =>
		Animated.timing(opacity, { toValue, duration, useNativeDriver: true }).start();

	return (
		<RNPressable {...rest} onPressIn={to(0.5, 100)} onPressOut={to(1, 200)}>
			<Animated.View style={{ opacity }}>{children as React.ReactNode}</Animated.View>
		</RNPressable>
	);
}
```
