import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  BackHandler,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordButton, CircularWaveform } from '../components';
import { useAudioRecording, useWhisper } from '../hooks';
import { modelManager } from '../services/whisper';
import { sharedStorage } from '../services/storage/SharedStorage';

const SELECTED_MODEL_KEY = 'selectedModel';

export default function RecordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [transcription, setTranscription] = useState('');
  const [status, setStatus] = useState<'idle' | 'recording' | 'processing' | 'done'>('idle');

  const { isRecording, duration, level, startRecording, stopRecording, checkPermissions } =
    useAudioRecording();
  const { isReady, isLoading, loadModel, transcribe } = useWhisper();

  // Load model on mount
  useEffect(() => {
    initializeModel();
  }, []);

  // Handle back button on Android
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isRecording) {
        handleCancel();
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [isRecording]);

  const initializeModel = async () => {
    try {
      const modelId = await AsyncStorage.getItem(SELECTED_MODEL_KEY);

      if (modelId) {
        const state = await modelManager.getModelState(modelId);
        if (state.status === 'downloaded') {
          await loadModel(modelId);
          return;
        }
      }

      // Try to load any available model
      const downloadedModels = await modelManager.getDownloadedModels();
      if (downloadedModels.length > 0) {
        await loadModel(downloadedModels[0]);
      } else {
        Alert.alert(
          'No Model Available',
          'Please download a model first.',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    } catch (error) {
      console.error('Error initializing model:', error);
      Alert.alert('Error', 'Failed to initialize the AI model.');
    }
  };

  const handleRecordToggle = async () => {
    if (status === 'processing') return;

    if (isRecording) {
      // Stop recording and transcribe
      setStatus('processing');
      const result = await stopRecording();

      if (result?.uri) {
        const transcriptionResult = await transcribe(result.uri);

        if (transcriptionResult?.text) {
          setTranscription(transcriptionResult.text);
          setStatus('done');

          // Save to shared storage for keyboard extension
          try {
            await sharedStorage.setTranscription(transcriptionResult.text);
          } catch (error) {
            console.error('Error saving to shared storage:', error);
          }
        } else {
          setStatus('idle');
          Alert.alert('Error', 'Could not transcribe the audio. Please try again.');
        }
      } else {
        setStatus('idle');
      }
    } else {
      // Start recording
      const hasPermission = await checkPermissions();
      if (!hasPermission) {
        Alert.alert(
          'Permission Required',
          'Please grant microphone permission to use voice input.'
        );
        return;
      }

      setTranscription('');
      setStatus('recording');
      await startRecording(60); // Max 60 seconds
    }
  };

  const handleCancel = async () => {
    if (isRecording) {
      await stopRecording();
    }
    setStatus('idle');
    setTranscription('');
  };

  const handleDone = () => {
    // Close and return to previous app
    router.back();
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusText = (): string => {
    switch (status) {
      case 'recording':
        return 'Listening...';
      case 'processing':
        return 'Transcribing...';
      case 'done':
        return 'Done!';
      default:
        if (isLoading) return 'Loading model...';
        if (!isReady) return 'Preparing...';
        return 'Tap to speak';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleCancel} style={styles.headerButton}>
            <Text style={styles.headerButtonText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Voice Input</Text>
          <TouchableOpacity
            onPress={handleDone}
            style={styles.headerButton}
            disabled={status !== 'done'}
          >
            <Text
              style={[
                styles.headerButtonText,
                status === 'done' && styles.headerButtonTextActive,
              ]}
            >
              Done
            </Text>
          </TouchableOpacity>
        </View>

        {/* Waveform visualization */}
        <View style={styles.visualizerSection}>
          <CircularWaveform
            level={level}
            isActive={isRecording}
            size={160}
            color="#ff6b6b"
          />
        </View>

        {/* Status text */}
        <View style={styles.statusSection}>
          <Text style={styles.statusText}>{getStatusText()}</Text>
          {status === 'recording' && (
            <Text style={styles.durationText}>{formatDuration(duration)}</Text>
          )}
        </View>

        {/* Transcription result */}
        {transcription ? (
          <View style={styles.transcriptionCard}>
            <Text style={styles.transcriptionText}>{transcription}</Text>
            <Text style={styles.transcriptionHint}>
              This text has been saved and is ready for your keyboard
            </Text>
          </View>
        ) : (
          <View style={styles.placeholderCard}>
            <Text style={styles.placeholderText}>
              Your transcription will appear here
            </Text>
          </View>
        )}

        {/* Record button */}
        <View style={styles.buttonSection}>
          <RecordButton
            isRecording={isRecording}
            level={level}
            disabled={status === 'processing' || isLoading || !isReady}
            size={80}
            onPress={handleRecordToggle}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 40,
  },
  headerButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  headerButtonText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 16,
  },
  headerButtonTextActive: {
    color: '#ff6b6b',
    fontWeight: '600',
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  visualizerSection: {
    alignItems: 'center',
    marginBottom: 30,
  },
  statusSection: {
    alignItems: 'center',
    marginBottom: 30,
  },
  statusText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '500',
  },
  durationText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
    marginTop: 8,
  },
  transcriptionCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  transcriptionText: {
    color: '#ffffff',
    fontSize: 18,
    lineHeight: 28,
  },
  transcriptionHint: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 12,
    marginTop: 16,
    textAlign: 'center',
  },
  placeholderCard: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  placeholderText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 16,
    textAlign: 'center',
  },
  buttonSection: {
    alignItems: 'center',
    paddingBottom: 20,
  },
});
