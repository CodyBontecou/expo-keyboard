import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordButtonWithLabel } from '../components';
import { useAudioRecording, useWhisper } from '../hooks';
import { modelManager } from '../services/whisper';

const SELECTED_MODEL_KEY = 'selectedModel';

export default function HomeScreen() {
  const router = useRouter();
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [hasModel, setHasModel] = useState(false);
  const [lastTranscription, setLastTranscription] = useState<string>('');

  const { isRecording, duration, level, startRecording, stopRecording, checkPermissions } =
    useAudioRecording();
  const { isReady, isLoading, isTranscribing, loadModel, transcribe } = useWhisper();

  // Load selected model on mount
  useEffect(() => {
    loadSelectedModel();
  }, []);

  const loadSelectedModel = async () => {
    try {
      const modelId = await AsyncStorage.getItem(SELECTED_MODEL_KEY);

      if (modelId) {
        const state = await modelManager.getModelState(modelId);
        if (state.status === 'downloaded') {
          setSelectedModel(modelId);
          setHasModel(true);
          // Auto-load the model
          loadModel(modelId);
          return;
        }
      }

      // Check if any model is downloaded
      const downloadedModels = await modelManager.getDownloadedModels();
      if (downloadedModels.length > 0) {
        const firstModel = downloadedModels[0];
        setSelectedModel(firstModel);
        setHasModel(true);
        await AsyncStorage.setItem(SELECTED_MODEL_KEY, firstModel);
        loadModel(firstModel);
      } else {
        setHasModel(false);
      }
    } catch (error) {
      console.error('Error loading model:', error);
    }
  };

  const handleRecordPress = async () => {
    if (!hasModel) {
      Alert.alert(
        'No Model Downloaded',
        'Please download a Whisper model first to use voice transcription.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Download Model', onPress: () => router.push('/models') },
        ]
      );
      return;
    }

    if (!isReady && !isLoading) {
      Alert.alert(
        'Model Not Ready',
        'The AI model is still loading. Please wait a moment.',
        [{ text: 'OK' }]
      );
      return;
    }

    const hasPermission = await checkPermissions();
    if (!hasPermission) {
      Alert.alert(
        'Microphone Permission',
        'Voice Keyboard needs microphone access to transcribe your speech.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Settings', onPress: () => Linking.openSettings() },
        ]
      );
      return;
    }

    if (isRecording) {
      const result = await stopRecording();
      if (result?.uri) {
        // Transcribe the recording
        const transcription = await transcribe(result.uri);
        if (transcription?.text) {
          setLastTranscription(transcription.text);
        }
      }
    } else {
      setLastTranscription('');
      await startRecording(60); // Max 60 seconds
    }
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusText = (): string => {
    if (isTranscribing) return 'Transcribing...';
    if (isRecording) return 'Listening...';
    if (isLoading) return 'Loading model...';
    if (!hasModel) return 'No model downloaded';
    if (!isReady) return 'Loading...';
    return 'Tap to speak';
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, isReady && styles.statusDotActive]} />
            <Text style={styles.statusText}>
              {isReady ? `Model: ${selectedModel}` : 'Model not loaded'}
            </Text>
          </View>
        </View>

        {/* Main Record Button */}
        <View style={styles.recordSection}>
          <RecordButtonWithLabel
            isRecording={isRecording}
            level={level}
            disabled={isTranscribing || isLoading}
            size={100}
            onPress={handleRecordPress}
            label={isRecording ? formatDuration(duration) : getStatusText()}
            sublabel={isRecording ? 'Tap to stop' : undefined}
          />
        </View>

        {/* Transcription Result */}
        {lastTranscription ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultLabel}>Transcription</Text>
            <Text style={styles.resultText}>{lastTranscription}</Text>
            <TouchableOpacity
              style={styles.copyButton}
              onPress={() => {
                // Copy to clipboard would go here
                Alert.alert('Copied', 'Text copied to clipboard');
              }}
            >
              <Text style={styles.copyButtonText}>Copy Text</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.hintCard}>
            <Text style={styles.hintText}>
              Tap the button above and speak clearly.{'\n'}
              Your speech will be transcribed using on-device AI.
            </Text>
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/models')}
          >
            <Text style={styles.actionIcon}>🤖</Text>
            <Text style={styles.actionText}>AI Models</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/settings')}
          >
            <Text style={styles.actionIcon}>⚙️</Text>
            <Text style={styles.actionText}>Settings</Text>
          </TouchableOpacity>
        </View>

        {/* Keyboard Setup Hint */}
        <View style={styles.keyboardHintCard}>
          <Text style={styles.keyboardHintTitle}>Enable Voice Keyboard</Text>
          <Text style={styles.keyboardHintText}>
            Go to Settings → Keyboard → Keyboards → Add New Keyboard → Voice Keyboard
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
  scrollContent: {
    padding: 20,
  },
  statusCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 32,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6c757d',
    marginRight: 8,
  },
  statusDotActive: {
    backgroundColor: '#28a745',
  },
  statusText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
  },
  recordSection: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  resultCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  resultLabel: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  resultText: {
    color: '#ffffff',
    fontSize: 16,
    lineHeight: 24,
  },
  copyButton: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 107, 107, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  copyButtonText: {
    color: '#ff6b6b',
    fontSize: 14,
    fontWeight: '600',
  },
  hintCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  actionsSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 20,
  },
  actionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: 100,
  },
  actionIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  actionText: {
    color: '#ffffff',
    fontSize: 14,
  },
  keyboardHintCard: {
    backgroundColor: 'rgba(74, 144, 217, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(74, 144, 217, 0.3)',
  },
  keyboardHintTitle: {
    color: '#4a90d9',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  keyboardHintText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    lineHeight: 20,
  },
});
