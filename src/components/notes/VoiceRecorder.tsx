'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface VoiceRecorderProps {
  onRecordingComplete: (file: File, durationSeconds: number) => void;
  className?: string;
}

/**
 * Voice recorder component using the MediaRecorder API.
 * Provides record/pause/resume/stop controls, duration timer, and playback.
 */
export function VoiceRecorder({
  onRecordingComplete,
  className,
}: VoiceRecorderProps) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const pausedTimeRef = useRef<number>(0);
  const pauseStartRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const [state, setState] = useState<
    | 'idle'
    | 'recording'
    | 'paused'
    | 'preview'
  >('idle');
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const cleanup = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const handleRequestMic = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      return stream;
    } catch {
      setError('Microphone access denied or unavailable.');
      return null;
    }
  }, []);

  const handleStartRecording = async () => {
    setError(null);
    const stream = await handleRequestMic();
    if (!stream) return;

    const mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'audio/webm',
    });

    mediaRecorderRef.current = mediaRecorder;
    audioChunksRef.current = [];
    startTimeRef.current = Date.now();
    pausedTimeRef.current = 0;
    pauseStartRef.current = null;
    setIsPaused(false);
    setState('recording');
    setDuration(0);

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };

    mediaRecorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      const durationSeconds =
        (Date.now() - (startTimeRef.current ?? 0) - pausedTimeRef.current) /
        1000;
      audioUrlRef.current = URL.createObjectURL(blob);
      setState('preview');
      setDuration(Math.max(0, durationSeconds));
    };

    mediaRecorder.onerror = () => {
      setError('Recording failed.');
      stream.getTracks().forEach((track) => track.stop());
      setState('idle');
    };

    mediaRecorder.start(100);

    timerRef.current = window.setInterval(() => {
      const elapsed =
        (Date.now() - (startTimeRef.current ?? 0) - pausedTimeRef.current) /
        1000;
      setDuration(Math.max(0, elapsed));
    }, 1000);
  };

  const handlePauseRecording = () => {
    if (!mediaRecorderRef.current) return;
    if (mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      if (pauseStartRef.current) {
        pausedTimeRef.current += Date.now() - pauseStartRef.current;
        pauseStartRef.current = null;
      }
    } else {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      pauseStartRef.current = Date.now();
    }
    setState((prev) => (prev === 'recording' ? 'paused' : 'recording'));
  };

  const handleStopRecording = async () => {
    if (!mediaRecorderRef.current) return;
    mediaRecorderRef.current.stop();
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleConfirm = () => {
    if (!audioUrlRef.current) return;
    const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
    const file = new File([blob], `voice-${Date.now()}.webm`, {
      type: 'audio/webm',
    });
    const durationSeconds =
      (Date.now() - (startTimeRef.current ?? 0) - pausedTimeRef.current) /
      1000;
    onRecordingComplete(file, Math.max(0, durationSeconds));
    setState('idle');
    cleanup();
  };

  const handleCancel = () => {
    cleanup();
    setState('idle');
    setDuration(0);
    setError(null);
    setIsPaused(false);
  };

  const handlePlay = () => {
    if (!audioUrlRef.current) return;
    const audio = new Audio(audioUrlRef.current);
    audio.play().catch(() => {
      // Autoplay may be blocked; user can try again.
    });
  };

  const handleStopPlayback = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  if (state === 'idle') {
    return (
      <div className={cn('flex flex-col gap-3', className)}>
        <button
          type="button"
          onClick={handleStartRecording}
          disabled={Boolean(error)}
          className="flex items-center justify-center gap-2 rounded-full border border-keep-border bg-transparent px-4 py-2 text-sm font-medium text-keep-text transition-colors hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
        >
          <Mic className="h-4 w-4" />
          <span>Record voice</span>
        </button>
        {error && (
          <p className="text-xs text-red-500">{error}</p>
        )}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-keep-text-secondary">
          {formatTime(duration)}
        </span>
        {state === 'preview' ? (
          <button
            type="button"
            onClick={handleCancel}
            className="rounded p-1.5 text-keep-text-secondary hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {state === 'recording' || state === 'paused' ? (
        <div className="flex items-center justify-center gap-3">
          {isPaused ? (
            <button
              type="button"
              onClick={handlePauseRecording}
              className="rounded-full bg-keep-accent text-keep-accent-fg p-3 hover:bg-keep-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
              aria-label="Resume recording"
            >
              <Play className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePauseRecording}
              className="rounded-full bg-keep-bg text-keep-text p-3 hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
              aria-label="Pause recording"
            >
              <Pause className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleStopRecording}
            className="rounded-full bg-red-500 text-white p-3 hover:bg-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            aria-label="Stop recording"
          >
            <Square className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handlePlay}
            className="rounded-full bg-keep-bg text-keep-text p-3 hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
            aria-label="Play recording"
          >
            <Play className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={handleStopPlayback}
            className="rounded-full bg-keep-bg text-keep-text p-3 hover:bg-keep-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-keep-accent"
            aria-label="Stop playback"
          >
            <Square className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-full bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="Save recording"
          >
            Save
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-full p-1.5 text-keep-text-secondary hover:bg-keep-hover hover:text-keep-text focus-visible:outline-none"
            aria-label="Cancel recording"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
