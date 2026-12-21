---
name: foodlens-mobile-ui
description: Add or modify an Expo Router screen in the FoodLens AI mobile app. Use when creating a screen, adding navigation, wiring a home quick action, or fixing React Native styling and type errors in mobile/.
---

# FoodLens Mobile UI

## When to use
- Adding a new screen or component in `mobile/app/`
- Wiring navigation or a home-screen quick action
- Fixing a React Native screen's styles or TypeScript errors

## Steps

1. **Create/edit the screen** at `mobile/app/<screen>.tsx`.

2. **Import from the theme** and build theme-aware styles:
   ```tsx
   import { COLORS, SIZES } from '@/constants/theme';
   import { useThemedStyles } from '@/services/theme';

   export default function MyScreen() {
     const styles = useThemedStyles(baseStyles);
     // ...
   }

   const baseStyles = StyleSheet.create({ /* light colours */ });
   ```
   Dark mode works by remapping `baseStyles` at render time - never hardcode colours inline.

3. **Register the route** in `mobile/app/_layout.tsx`:
   ```tsx
   <Stack.Screen name="<screen>" options={{ headerShown: false }} />
   ```

4. **Add a home quick action** (if user-facing) in `mobile/app/index.tsx`:
   ```tsx
   <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/<screen>')}>
     <View style={styles.actionIcon}>🔧</View>
     <Text style={styles.actionLabel}>Label</Text>
   </TouchableOpacity>
   ```

5. **Add API calls** in `mobile/services/api.ts` (talk to the backend only - never embed keys).

6. **Common gotchas:**
   - `StatusBar` from `expo-status-bar` accepts only `style` (no `backgroundColor`).
   - Use `CameraView` (not `Camera`) from `expo-camera`; the facing prop is `facing`.
   - Install packages with `npm install --legacy-peer-deps`.

7. **Verify:**
   ```powershell
   cd mobile
   npx tsc --noEmit
   npm test
   ```
