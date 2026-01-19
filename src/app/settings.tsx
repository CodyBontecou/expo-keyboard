import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Linking,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { modelManager } from '../services/whisper';

const SETTINGS_KEYS = {
  AUTO_INSERT: 'settings.autoInsert',
  HAPTIC_FEEDBACK: 'settings.hapticFeedback',
  SHOW_PROCESSING_TIME: 'settings.showProcessingTime',
  LANGUAGE: 'settings.language',
  SELECTED_MODEL: 'selectedModel',
};

interface SettingsState {
  autoInsert: boolean;
  hapticFeedback: boolean;
  showProcessingTime: boolean;
  language: string;
  selectedModel: string | null;
}

export default function SettingsScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<SettingsState>({
    autoInsert: true,
    hapticFeedback: true,
    showProcessingTime: false,
    language: 'en',
    selectedModel: null,
  });
  const [storageUsed, setStorageUsed] = useState(0);

  useEffect(() => {
    loadSettings();
    loadStorageInfo();
  }, []);

  const loadSettings = async () => {
    try {
      const [autoInsert, hapticFeedback, showProcessingTime, language, selectedModel] =
        await Promise.all([
          AsyncStorage.getItem(SETTINGS_KEYS.AUTO_INSERT),
          AsyncStorage.getItem(SETTINGS_KEYS.HAPTIC_FEEDBACK),
          AsyncStorage.getItem(SETTINGS_KEYS.SHOW_PROCESSING_TIME),
          AsyncStorage.getItem(SETTINGS_KEYS.LANGUAGE),
          AsyncStorage.getItem(SETTINGS_KEYS.SELECTED_MODEL),
        ]);

      setSettings({
        autoInsert: autoInsert !== 'false',
        hapticFeedback: hapticFeedback !== 'false',
        showProcessingTime: showProcessingTime === 'true',
        language: language || 'en',
        selectedModel,
      });
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadStorageInfo = async () => {
    const used = await modelManager.getTotalStorageUsed();
    setStorageUsed(used);
  };

  const updateSetting = async (key: keyof SettingsState, value: boolean | string) => {
    const storageKey = SETTINGS_KEYS[key.toUpperCase() as keyof typeof SETTINGS_KEYS];
    if (storageKey) {
      await AsyncStorage.setItem(storageKey, String(value));
    }
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const openSystemSettings = () => {
    Linking.openSettings();
  };

  const openKeyboardSettings = () => {
    // On iOS, this would ideally open keyboard settings directly
    // but we can only open general settings
    Alert.alert(
      'Enable Voice Keyboard',
      'Go to Settings → General → Keyboard → Keyboards → Add New Keyboard → Voice Keyboard',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: openSystemSettings },
      ]
    );
  };

  const clearAllData = () => {
    Alert.alert(
      'Clear All Data',
      'This will delete all downloaded models and reset settings. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Data',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete all models
              const models = await modelManager.getDownloadedModels();
              for (const modelId of models) {
                await modelManager.deleteModel(modelId);
              }
              // Clear AsyncStorage
              await AsyncStorage.clear();
              // Reload
              loadSettings();
              loadStorageInfo();
              Alert.alert('Done', 'All data has been cleared.');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear data.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView}>
        {/* Keyboard Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Keyboard</Text>

          <TouchableOpacity style={styles.row} onPress={openKeyboardSettings}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Enable Keyboard</Text>
              <Text style={styles.rowSubtitle}>
                Add Voice Keyboard to your keyboards
              </Text>
            </View>
            <Text style={styles.rowChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.row}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Auto-Insert Text</Text>
              <Text style={styles.rowSubtitle}>
                Automatically insert transcription when done
              </Text>
            </View>
            <Switch
              value={settings.autoInsert}
              onValueChange={(value) => updateSetting('autoInsert', value)}
              trackColor={{ false: '#3e3e5e', true: '#ff6b6b' }}
            />
          </View>

          <View style={styles.row}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Haptic Feedback</Text>
              <Text style={styles.rowSubtitle}>
                Vibrate when recording starts and stops
              </Text>
            </View>
            <Switch
              value={settings.hapticFeedback}
              onValueChange={(value) => updateSetting('hapticFeedback', value)}
              trackColor={{ false: '#3e3e5e', true: '#ff6b6b' }}
            />
          </View>
        </View>

        {/* AI Model Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI Model</Text>

          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/models')}
          >
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Manage Models</Text>
              <Text style={styles.rowSubtitle}>
                {settings.selectedModel
                  ? `Current: ${settings.selectedModel}`
                  : 'No model selected'}
              </Text>
            </View>
            <Text style={styles.rowChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.row}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Show Processing Time</Text>
              <Text style={styles.rowSubtitle}>
                Display transcription duration
              </Text>
            </View>
            <Switch
              value={settings.showProcessingTime}
              onValueChange={(value) => updateSetting('showProcessingTime', value)}
              trackColor={{ false: '#3e3e5e', true: '#ff6b6b' }}
            />
          </View>
        </View>

        {/* Storage Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Storage</Text>

          <View style={styles.row}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Models Storage</Text>
              <Text style={styles.rowSubtitle}>
                {modelManager.formatBytes(storageUsed)} used
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.row} onPress={clearAllData}>
            <View style={styles.rowContent}>
              <Text style={[styles.rowTitle, styles.destructiveText]}>
                Clear All Data
              </Text>
              <Text style={styles.rowSubtitle}>
                Delete models and reset settings
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* About Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>

          <View style={styles.row}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Version</Text>
            </View>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>

          <View style={styles.row}>
            <View style={styles.rowContent}>
              <Text style={styles.rowTitle}>Powered by</Text>
            </View>
            <Text style={styles.rowValue}>Whisper.cpp</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Voice Keyboard uses on-device AI for speech-to-text.{'\n'}
            Your voice data never leaves your device.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    marginTop: 24,
    marginHorizontal: 16,
  },
  sectionTitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    marginLeft: 4,
  },
  row: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  rowContent: {
    flex: 1,
  },
  rowTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  rowSubtitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
    marginTop: 2,
  },
  rowValue: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 16,
  },
  rowChevron: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 24,
    fontWeight: '300',
  },
  destructiveText: {
    color: '#ff6b6b',
  },
  footer: {
    padding: 24,
    alignItems: 'center',
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});
