import { Audio, AVPlaybackStatus } from 'expo-av';
import * as FileSystem from 'expo-file-system';

export interface RecordingOptions {
  onLevelUpdate?: (level: number) => void;
  maxDuration?: number; // in seconds
}

export interface RecordingResult {
  uri: string;
  duration: number;
  fileSize: number;
}

// Recording preset optimized for Whisper (16kHz mono WAV)
const WHISPER_RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: true,
  android: {
    extension: '.wav',
    outputFormat: Audio.AndroidOutputFormat.DEFAULT,
    audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 256000,
  },
  ios: {
    extension: '.wav',
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 256000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/wav',
    bitsPerSecond: 256000,
  },
};

export class AudioRecorder {
  private recording: Audio.Recording | null = null;
  private levelUpdateInterval: ReturnType<typeof setInterval> | null = null;
  private recordingStartTime: number = 0;
  private onLevelUpdate?: (level: number) => void;
  private maxDuration?: number;
  private maxDurationTimeout?: ReturnType<typeof setTimeout>;

  async requestPermissions(): Promise<boolean> {
    const { status } = await Audio.requestPermissionsAsync();
    return status === 'granted';
  }

  async checkPermissions(): Promise<boolean> {
    const { status } = await Audio.getPermissionsAsync();
    return status === 'granted';
  }

  async startRecording(options: RecordingOptions = {}): Promise<void> {
    // Check permissions first
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      throw new Error('Microphone permission not granted');
    }

    // Stop any existing recording
    if (this.recording) {
      await this.stopRecording();
    }

    this.onLevelUpdate = options.onLevelUpdate;
    this.maxDuration = options.maxDuration;

    // Configure audio mode for recording
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
    });

    // Create and start recording
    const { recording } = await Audio.Recording.createAsync(
      WHISPER_RECORDING_OPTIONS,
      this.handleRecordingStatusUpdate.bind(this),
      100 // Update interval in ms for metering
    );

    this.recording = recording;
    this.recordingStartTime = Date.now();

    // Start level monitoring
    if (this.onLevelUpdate) {
      this.levelUpdateInterval = setInterval(async () => {
        await this.updateLevel();
      }, 50);
    }

    // Set max duration timeout if specified
    if (this.maxDuration) {
      this.maxDurationTimeout = setTimeout(async () => {
        if (this.recording) {
          await this.stopRecording();
        }
      }, this.maxDuration * 1000);
    }
  }

  private handleRecordingStatusUpdate(status: Audio.RecordingStatus): void {
    if (!status.isRecording && status.isDoneRecording) {
      // Recording finished
      this.cleanup();
    }
  }

  private async updateLevel(): Promise<void> {
    if (this.recording && this.onLevelUpdate) {
      try {
        const status = await this.recording.getStatusAsync();
        if (status.isRecording && status.metering !== undefined) {
          // Convert dB to a 0-1 range
          // Typical range is -160 (silence) to 0 (max)
          const normalizedLevel = Math.max(0, Math.min(1, (status.metering + 60) / 60));
          this.onLevelUpdate(normalizedLevel);
        }
      } catch {
        // Ignore errors during level update
      }
    }
  }

  async stopRecording(): Promise<RecordingResult | null> {
    if (!this.recording) {
      return null;
    }

    // Cleanup timers
    this.cleanup();

    try {
      const status = await this.recording.getStatusAsync();
      await this.recording.stopAndUnloadAsync();

      const uri = this.recording.getURI();
      this.recording = null;

      if (!uri) {
        throw new Error('No recording URI available');
      }

      // Get file info
      const fileInfo = await FileSystem.getInfoAsync(uri);
      const duration = status.durationMillis ? status.durationMillis / 1000 : 0;

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      return {
        uri,
        duration,
        fileSize: fileInfo.exists && fileInfo.size ? fileInfo.size : 0,
      };
    } catch (error) {
      this.recording = null;
      throw error;
    }
  }

  async cancelRecording(): Promise<void> {
    if (!this.recording) {
      return;
    }

    this.cleanup();

    try {
      const uri = this.recording.getURI();
      await this.recording.stopAndUnloadAsync();
      this.recording = null;

      // Delete the recording file
      if (uri) {
        await FileSystem.deleteAsync(uri, { idempotent: true });
      }

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });
    } catch {
      this.recording = null;
    }
  }

  private cleanup(): void {
    if (this.levelUpdateInterval) {
      clearInterval(this.levelUpdateInterval);
      this.levelUpdateInterval = null;
    }
    if (this.maxDurationTimeout) {
      clearTimeout(this.maxDurationTimeout);
      this.maxDurationTimeout = undefined;
    }
    this.onLevelUpdate = undefined;
  }

  isRecording(): boolean {
    return this.recording !== null;
  }

  getRecordingDuration(): number {
    if (!this.recording || !this.recordingStartTime) {
      return 0;
    }
    return (Date.now() - this.recordingStartTime) / 1000;
  }
}

export const audioRecorder = new AudioRecorder();
