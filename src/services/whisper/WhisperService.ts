import { initWhisper, WhisperContext } from 'whisper.rn';
import type { TranscriptionResult, WhisperOptions } from './types';
import { modelManager } from './ModelManager';

export class WhisperService {
  private context: WhisperContext | null = null;
  private currentModelId: string | null = null;
  private isInitializing = false;

  async initialize(modelId: string): Promise<void> {
    // If already initialized with same model, skip
    if (this.context && this.currentModelId === modelId) {
      return;
    }

    // Prevent concurrent initialization
    if (this.isInitializing) {
      throw new Error('Whisper is already initializing');
    }

    this.isInitializing = true;

    try {
      // Release existing context if any
      await this.release();

      // Get model path
      const state = await modelManager.getModelState(modelId);

      if (state.status !== 'downloaded' || !state.localPath) {
        throw new Error(`Model ${modelId} is not downloaded`);
      }

      // Initialize whisper context
      this.context = await initWhisper({
        filePath: state.localPath,
        // Enable CoreML on iOS for better performance (if available)
        useCoreMLIos: true,
        // Use GPU acceleration on Android if available
        useGpu: true,
      });

      this.currentModelId = modelId;
    } finally {
      this.isInitializing = false;
    }
  }

  async transcribe(audioPath: string, options: WhisperOptions = {}): Promise<TranscriptionResult> {
    if (!this.context) {
      throw new Error('Whisper not initialized. Call initialize() first.');
    }

    const startTime = Date.now();

    const result = await this.context.transcribe(audioPath, {
      language: options.language || 'en',
      translate: options.translate || false,
      maxLen: options.maxLen || 0,
      tokenTimestamps: options.tokenTimestamps || false,
    });

    const processingTimeMs = Date.now() - startTime;

    return {
      text: result.result.trim(),
      segments: result.segments?.map((seg) => ({
        text: seg.text,
        start: seg.t0,
        end: seg.t1,
      })),
      processingTimeMs,
    };
  }

  async transcribeRealtime(
    sampleRate: number,
    onTranscript: (text: string, isFinal: boolean) => void,
    options: WhisperOptions = {}
  ): Promise<{
    subscribe: (pcmData: Float32Array) => void;
    stop: () => Promise<void>;
  }> {
    if (!this.context) {
      throw new Error('Whisper not initialized. Call initialize() first.');
    }

    // Use whisper.rn's realtime transcription
    const { stop, subscribe } = await this.context.transcribeRealtime({
      language: options.language || 'en',
      realtimeAudioSec: 30,
      realtimeAudioSliceSec: 3,
      audioOutputPath: '',
    });

    // Subscribe to transcription updates
    subscribe((result) => {
      if (result.isCapturing) {
        onTranscript(result.data?.result || '', false);
      } else {
        onTranscript(result.data?.result || '', true);
      }
    });

    return {
      subscribe: (pcmData: Float32Array) => {
        // Convert Float32Array to samples for whisper.rn
        // Note: May need to handle sample format conversion
      },
      stop: async () => {
        await stop();
      },
    };
  }

  async release(): Promise<void> {
    if (this.context) {
      try {
        await this.context.release();
      } catch {
        // Ignore release errors
      }
      this.context = null;
      this.currentModelId = null;
    }
  }

  isReady(): boolean {
    return this.context !== null && !this.isInitializing;
  }

  getCurrentModel(): string | null {
    return this.currentModelId;
  }
}

export const whisperService = new WhisperService();
