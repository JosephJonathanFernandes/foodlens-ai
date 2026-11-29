/**
 * Speech service using expo-speech for text-to-speech voice explanations.
 * Works locally on the device - no backend required.
 */

import * as Speech from 'expo-speech';

let isSpeaking = false;

/**
 * Speak text using device text-to-speech.
 * @param text - The text to speak
 * @param language - Language code (e.g., 'en', 'hi', 'mr')
 */
export async function speak(text: string, language?: string): Promise<void> {
  if (isSpeaking) {
    await Speech.stop();
  }

  const voice = language ? { language } : undefined;

  isSpeaking = true;
  try {
    await Speech.speak(text, {
      language: language ?? 'en-US',
      pitch: 1.0,
      rate: 0.9,
      volume: 1.0,
      onDone: () => {
        isSpeaking = false;
      },
      onError: () => {
        isSpeaking = false;
      },
    });
  } catch (error) {
    console.error('Speech error:', error);
    isSpeaking = false;
  }
}

/**
 * Stop any ongoing speech.
 */
export async function stopSpeaking(): Promise<void> {
  await Speech.stop();
  isSpeaking = false;
}

/**
 * Check if speech is currently active.
 */
export function getIsSpeaking(): boolean {
  return isSpeaking;
}

/**
 * Get available speech languages/voices.
 */
export async function getAvailableLanguages(): Promise<string[]> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    return voices.map((v) => v.language).filter(Boolean);
  } catch {
    return [];
  }
}
