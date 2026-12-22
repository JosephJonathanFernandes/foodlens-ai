import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { hydrateStorage } from '@/services/storage';
import { ThemeProvider } from '@/services/theme';

export default function RootLayout() {
  const [documentReady, setDocumentReady] = useState(false);

  useEffect(() => {
    hydrateStorage().finally(() => setDocumentReady(true));
  }, []);

  if (!documentReady) {
    return null;
  }

  return (
    <ThemeProvider>
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="scan" options={{ headerShown: false }} />
      <Stack.Screen name="review" options={{ headerShown: false }} />
      <Stack.Screen name="report" options={{ headerShown: false }} />
      <Stack.Screen name="ocr-results" options={{ headerShown: false }} />
      <Stack.Screen name="history" options={{ headerShown: false }} />
      <Stack.Screen name="compare" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen name="shopping" options={{ headerShown: false }} />
      <Stack.Screen name="expiry" options={{ headerShown: false }} />
      <Stack.Screen name="product-lookup" options={{ headerShown: false }} />
      <Stack.Screen name="diary" options={{ headerShown: false }} />
      <Stack.Screen name="pantry" options={{ headerShown: false }} />
      <Stack.Screen name="glossary" options={{ headerShown: false }} />
      <Stack.Screen name="mealplan" options={{ headerShown: false }} />
    </Stack>
    </ThemeProvider>
  );
}
