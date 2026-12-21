---
trigger: glob
globs: mobile/**/*.{ts,tsx}
---

# Mobile rules (Expo / React Native)

- `expo-status-bar` `StatusBar` accepts only `style` - do not pass `backgroundColor`.
- Build styles as `baseStyles` and use `const styles = useThemedStyles(baseStyles)` for dark mode.
- Use Expo Router (`app/` directory); import `Link`, `router`, `useLocalSearchParams` from `expo-router`.
- Use `CameraView` (not `Camera`) from `expo-camera`; the facing prop is `facing`.
- Install packages with `npm install --legacy-peer-deps` (peer conflicts); prefer `npx expo install`
  for native modules.
- Never hardcode API keys - the app talks to the backend only.
- Verify with `npx tsc --noEmit` and `npm test`.
