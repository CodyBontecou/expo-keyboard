declare module 'whisper.rn' {
  export interface WhisperContextOptions {
    filePath: string;
    useCoreMLIos?: boolean;
    useGpu?: boolean;
  }

  export interface TranscribeOptions {
    language?: string;
    translate?: boolean;
    maxLen?: number;
    tokenTimestamps?: boolean;
  }

  export interface TranscribeResult {
    result: string;
    segments?: Array<{
      text: string;
      t0: number;
      t1: number;
    }>;
  }

  export interface RealtimeTranscribeOptions {
    language?: string;
    realtimeAudioSec?: number;
    realtimeAudioSliceSec?: number;
    audioOutputPath?: string;
  }

  export interface RealtimeResult {
    isCapturing: boolean;
    data?: {
      result: string;
    };
  }

  export interface WhisperContext {
    transcribe(audioPath: string, options?: TranscribeOptions): Promise<TranscribeResult>;
    transcribeRealtime(options: RealtimeTranscribeOptions): Promise<{
      stop: () => Promise<void>;
      subscribe: (callback: (result: RealtimeResult) => void) => void;
    }>;
    release(): Promise<void>;
  }

  export function initWhisper(options: WhisperContextOptions): Promise<WhisperContext>;
}
