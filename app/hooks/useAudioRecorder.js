import { useState, useRef, useCallback } from 'react';
import { MIC_ERROR_MESSAGES, isRecordingSupported, micErrorMessage } from '../lib/micErrors';
import {
  AUDIO_SOURCES,
  TAB_AUDIO_ERROR_MESSAGES,
  isDisplayAudioSupported,
  tabAudioErrorMessage,
  usesDisplayAudio,
  usesMicrophone,
} from '../lib/audioSources';

/** Stop every captured track and close the mixing AudioContext, if any. */
function releaseCapture(streamsRef, audioContextRef) {
  streamsRef.current.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
  streamsRef.current = [];
  audioContextRef.current?.close().catch(() => {});
  audioContextRef.current = null;
}

/**
 * MediaRecorder with 30s timeslice. Exposes flushChunk() to request an early blob
 * (manual refresh → transcribe → suggestions).
 * startRecording(source) captures the microphone, tab/system audio (getDisplayMedia),
 * or both mixed through an AudioContext — see AUDIO_SOURCES.
 * Capture failures are reported through onError(message) instead of alert().
 */
export function useAudioRecorder(onChunkReady, onError) {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const streamsRef = useRef([]);
  const audioContextRef = useRef(null);
  const flushWaiterRef = useRef(null);
  const manualFlushPendingRef = useRef(false);

  const stopRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.requestData();
      } catch {
        /* ignore */
      }
      mr.stop();
    }

    releaseCapture(streamsRef, audioContextRef);

    setIsRecording(false);
    mediaRecorderRef.current = null;
    manualFlushPendingRef.current = false;
    if (flushWaiterRef.current) {
      flushWaiterRef.current.resolve(false);
      flushWaiterRef.current = null;
    }
  }, []);

  const startRecording = useCallback(
    async (source = AUDIO_SOURCES.mic) => {
      const MediaRecorderCtor = typeof MediaRecorder === 'undefined' ? undefined : MediaRecorder;
      const nav = typeof navigator === 'undefined' ? undefined : navigator;

      if (usesMicrophone(source) && !isRecordingSupported(nav, MediaRecorderCtor)) {
        onError?.(MIC_ERROR_MESSAGES.unsupported);
        return;
      }
      if (usesDisplayAudio(source) && (!isDisplayAudioSupported(nav) || !MediaRecorderCtor)) {
        onError?.(TAB_AUDIO_ERROR_MESSAGES.unsupported);
        return;
      }

      let stage = 'mic';
      try {
        let displayAudio = null;
        if (usesDisplayAudio(source)) {
          stage = 'display';
          // Browsers only offer audio alongside a tab/screen share, so video must be requested too.
          const displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true,
            systemAudio: 'include',
          });
          streamsRef.current.push(displayStream);

          const audioTracks = displayStream.getAudioTracks();
          if (audioTracks.length === 0) {
            stage = 'noAudioTrack';
            throw new Error('Shared surface has no audio track');
          }
          displayAudio = new MediaStream(audioTracks);
          // "Stop sharing" in the browser UI ends the tracks; stop recording with it.
          audioTracks[0].addEventListener('ended', stopRecording);
        }

        let micStream = null;
        if (usesMicrophone(source)) {
          stage = 'mic';
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          streamsRef.current.push(micStream);
        }

        let stream = micStream || displayAudio;
        if (micStream && displayAudio) {
          const ctx = new AudioContext();
          audioContextRef.current = ctx;
          const destination = ctx.createMediaStreamDestination();
          ctx.createMediaStreamSource(micStream).connect(destination);
          ctx.createMediaStreamSource(displayAudio).connect(destination);
          stream = destination.stream;
        }

        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

        const mediaRecorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = async (event) => {
          const isManualEvent = manualFlushPendingRef.current;
          if (isManualEvent) manualFlushPendingRef.current = false;

          const waiter = flushWaiterRef.current;

          if (!event.data || event.data.size === 0) {
            if (waiter && isManualEvent) {
              flushWaiterRef.current = null;
              waiter.resolve(true);
            }
            return;
          }

          const audioFile = new File([event.data], 'chunk.webm', {
            type: mimeType,
          });

          try {
            await onChunkReady(audioFile);
          } finally {
            if (waiter && isManualEvent) {
              flushWaiterRef.current = null;
              waiter.resolve(true);
            }
          }
        };

        mediaRecorder.start(30000);
        setIsRecording(true);
      } catch (error) {
        console.error('Failed to start audio capture:', error);
        releaseCapture(streamsRef, audioContextRef);
        if (stage === 'noAudioTrack') {
          onError?.(TAB_AUDIO_ERROR_MESSAGES.noAudioTrack);
        } else if (stage === 'display') {
          onError?.(tabAudioErrorMessage(error));
        } else {
          onError?.(micErrorMessage(error));
        }
      }
    },
    [onChunkReady, onError, stopRecording]
  );

  const flushChunk = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (!mr || mr.state !== 'recording') {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      const token = {};
      flushWaiterRef.current = { resolve, token };
      manualFlushPendingRef.current = true;
      mr.requestData();

      setTimeout(() => {
        if (flushWaiterRef.current?.token === token) {
          flushWaiterRef.current = null;
          manualFlushPendingRef.current = false;
          resolve(false);
        }
      }, 12000);
    });
  }, []);

  return {
    isRecording,
    startRecording,
    stopRecording,
    flushChunk,
  };
}
