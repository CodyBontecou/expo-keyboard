import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Keys for shared data
const KEYS = {
  LATEST_TRANSCRIPTION: 'latestTranscription',
  TRANSCRIPTION_TIMESTAMP: 'transcriptionTimestamp',
  SELECTED_MODEL: 'selectedModel',
  SETTINGS: 'keyboardSettings',
};

// Note: For actual iOS App Groups implementation, you would need a native module.
// This implementation uses AsyncStorage as a fallback, which works within the app
// but won't share data with the keyboard extension until the native module is added.
//
// The native iOS implementation would use:
// UserDefaults(suiteName: "group.com.voicekeyboard.shared")

interface KeyboardSettings {
  autoInsert: boolean;
  hapticFeedback: boolean;
  language: string;
}

interface TranscriptionData {
  text: string;
  timestamp: number;
}

class SharedStorageService {
  private appGroupId: string;

  constructor() {
    this.appGroupId =
      Constants.expoConfig?.extra?.appGroupIdentifier || 'group.com.voicekeyboard.shared';
  }

  // Store the latest transcription for the keyboard extension to read
  async setTranscription(text: string): Promise<void> {
    const timestamp = Date.now();

    await AsyncStorage.multiSet([
      [KEYS.LATEST_TRANSCRIPTION, text],
      [KEYS.TRANSCRIPTION_TIMESTAMP, timestamp.toString()],
    ]);

    // In a real implementation, this would also write to App Groups:
    // await NativeSharedStorage.setString(KEYS.LATEST_TRANSCRIPTION, text);
    // await NativeSharedStorage.setNumber(KEYS.TRANSCRIPTION_TIMESTAMP, timestamp);
  }

  // Get the latest transcription (called by keyboard extension)
  async getTranscription(): Promise<TranscriptionData | null> {
    const [text, timestampStr] = await AsyncStorage.multiGet([
      KEYS.LATEST_TRANSCRIPTION,
      KEYS.TRANSCRIPTION_TIMESTAMP,
    ]);

    if (!text[1] || !timestampStr[1]) {
      return null;
    }

    const timestamp = parseInt(timestampStr[1], 10);

    // Check if transcription is recent (within 10 seconds)
    if (Date.now() - timestamp > 10000) {
      // Clear stale transcription
      await this.clearTranscription();
      return null;
    }

    return {
      text: text[1],
      timestamp,
    };
  }

  // Clear the transcription after it's been used
  async clearTranscription(): Promise<void> {
    await AsyncStorage.multiRemove([
      KEYS.LATEST_TRANSCRIPTION,
      KEYS.TRANSCRIPTION_TIMESTAMP,
    ]);
  }

  // Store the selected model for the keyboard to know which model to expect
  async setSelectedModel(modelId: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.SELECTED_MODEL, modelId);
  }

  async getSelectedModel(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.SELECTED_MODEL);
  }

  // Store keyboard settings
  async setKeyboardSettings(settings: KeyboardSettings): Promise<void> {
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  }

  async getKeyboardSettings(): Promise<KeyboardSettings | null> {
    const settingsStr = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (!settingsStr) return null;

    try {
      return JSON.parse(settingsStr) as KeyboardSettings;
    } catch {
      return null;
    }
  }

  // Get the App Group identifier (for native code reference)
  getAppGroupId(): string {
    return this.appGroupId;
  }
}

export const sharedStorage = new SharedStorageService();
