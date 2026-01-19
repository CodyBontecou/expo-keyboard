import { useState, useCallback, useEffect, useRef } from 'react';
import { whisperService, modelManager, type TranscriptionResult, type ModelState } from '../services/whisper';

interface UseWhisperReturn {
  isReady: boolean;
  isLoading: boolean;
  isTranscribing: boolean;
  currentModel: string | null;
  error: string | null;
  loadModel: (modelId: string) => Promise<void>;
  transcribe: (audioPath: string) => Promise<TranscriptionResult | null>;
  unload: () => Promise<void>;
}

export function useWhisper(): UseWhisperReturn {
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [currentModel, setCurrentModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadModel = useCallback(async (modelId: string) => {
    if (isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      // Check if model is downloaded
      const state = await modelManager.getModelState(modelId);

      if (state.status !== 'downloaded') {
        throw new Error(`Model ${modelId} is not downloaded. Please download it first.`);
      }

      // Initialize whisper with the model
      await whisperService.initialize(modelId);

      if (mountedRef.current) {
        setIsReady(true);
        setCurrentModel(modelId);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to load model');
        setIsReady(false);
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [isLoading]);

  const transcribe = useCallback(async (audioPath: string): Promise<TranscriptionResult | null> => {
    if (!isReady || isTranscribing) {
      return null;
    }

    setIsTranscribing(true);
    setError(null);

    try {
      const result = await whisperService.transcribe(audioPath);
      return result;
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Transcription failed');
      }
      return null;
    } finally {
      if (mountedRef.current) {
        setIsTranscribing(false);
      }
    }
  }, [isReady, isTranscribing]);

  const unload = useCallback(async () => {
    await whisperService.release();
    if (mountedRef.current) {
      setIsReady(false);
      setCurrentModel(null);
    }
  }, []);

  return {
    isReady,
    isLoading,
    isTranscribing,
    currentModel,
    error,
    loadModel,
    transcribe,
    unload,
  };
}
