import { useState, useCallback, useRef, useEffect } from 'react';
import { audioRecorder, type RecordingResult } from '../services/audio';

interface UseAudioRecordingReturn {
  isRecording: boolean;
  duration: number;
  level: number;
  hasPermission: boolean | null;
  error: string | null;
  startRecording: (maxDuration?: number) => Promise<void>;
  stopRecording: () => Promise<RecordingResult | null>;
  cancelRecording: () => Promise<void>;
  checkPermissions: () => Promise<boolean>;
}

export function useAudioRecording(): UseAudioRecordingReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [level, setLevel] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const durationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    // Check permissions on mount
    audioRecorder.checkPermissions().then((granted) => {
      if (mountedRef.current) {
        setHasPermission(granted);
      }
    });

    return () => {
      mountedRef.current = false;
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
    };
  }, []);

  const handleLevelUpdate = useCallback((newLevel: number) => {
    if (mountedRef.current) {
      setLevel(newLevel);
    }
  }, []);

  const startRecording = useCallback(async (maxDuration?: number) => {
    if (isRecording) return;

    setError(null);
    setDuration(0);
    setLevel(0);

    try {
      await audioRecorder.startRecording({
        onLevelUpdate: handleLevelUpdate,
        maxDuration,
      });

      if (mountedRef.current) {
        setIsRecording(true);
        setHasPermission(true);

        // Start duration counter
        const startTime = Date.now();
        durationIntervalRef.current = setInterval(() => {
          if (mountedRef.current) {
            setDuration((Date.now() - startTime) / 1000);
          }
        }, 100);
      }
    } catch (err) {
      if (mountedRef.current) {
        const message = err instanceof Error ? err.message : 'Failed to start recording';
        setError(message);

        if (message.includes('permission')) {
          setHasPermission(false);
        }
      }
    }
  }, [isRecording, handleLevelUpdate]);

  const stopRecording = useCallback(async (): Promise<RecordingResult | null> => {
    if (!isRecording) return null;

    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    try {
      const result = await audioRecorder.stopRecording();

      if (mountedRef.current) {
        setIsRecording(false);
        setLevel(0);
      }

      return result;
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to stop recording');
        setIsRecording(false);
        setLevel(0);
      }
      return null;
    }
  }, [isRecording]);

  const cancelRecording = useCallback(async () => {
    if (!isRecording) return;

    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    await audioRecorder.cancelRecording();

    if (mountedRef.current) {
      setIsRecording(false);
      setDuration(0);
      setLevel(0);
    }
  }, [isRecording]);

  const checkPermissions = useCallback(async (): Promise<boolean> => {
    const granted = await audioRecorder.requestPermissions();
    if (mountedRef.current) {
      setHasPermission(granted);
    }
    return granted;
  }, []);

  return {
    isRecording,
    duration,
    level,
    hasPermission,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    checkPermissions,
  };
}
