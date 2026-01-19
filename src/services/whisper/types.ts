export interface WhisperModel {
  name: string;
  description: string;
  size: number;
  url: string;
}

export interface WhisperModels {
  [key: string]: WhisperModel;
}

export interface DownloadProgress {
  modelId: string;
  bytesWritten: number;
  totalBytes: number;
  progress: number;
}

export interface TranscriptionResult {
  text: string;
  segments?: TranscriptionSegment[];
  language?: string;
  processingTimeMs?: number;
}

export interface TranscriptionSegment {
  text: string;
  start: number;
  end: number;
}

export interface WhisperOptions {
  language?: string;
  translate?: boolean;
  maxLen?: number;
  tokenTimestamps?: boolean;
}

export type ModelStatus = 'not_downloaded' | 'downloading' | 'downloaded' | 'loading' | 'ready' | 'error';

export interface ModelState {
  status: ModelStatus;
  progress?: number;
  error?: string;
  localPath?: string;
}
