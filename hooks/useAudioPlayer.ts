import { useState, useCallback, useRef, useEffect } from 'react';

// --- Singleton AudioContext Management ---
let audioContext: AudioContext | null = null;
let isAudioUnlocked = false;

const getAudioContext = (): AudioContext => {
    if (typeof window === 'undefined') {
        throw new Error("AudioContext is not available in this environment.");
    }
    if (!audioContext || audioContext.state === 'closed') {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) {
            throw new Error("Web Audio API is not supported in this browser.");
        }
        audioContext = new AudioContext();
    }
    return audioContext;
};

/**
 * Attempts to create and resume the singleton AudioContext.
 * This MUST be called as a result of a direct user gesture (e.g., a click).
 * @returns A promise that resolves to true if the context is running, false otherwise.
 */
export const unlockAudio = async (): Promise<boolean> => {
    if (isAudioUnlocked) return true;
    try {
        const ctx = getAudioContext();
        // If it's suspended, try to resume it.
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }
        // Check if the context is running now (either it was already, or resume succeeded)
        isAudioUnlocked = ctx.state === 'running';
        return isAudioUnlocked;
    } catch (e) {
        console.error("Failed to unlock audio context:", e);
        isAudioUnlocked = false;
        return false;
    }
};

// --- Audio Data Decoding Helpers ---

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodePcmData(
  data: Uint8Array,
  sampleRate: number,
): Promise<AudioBuffer> {
  const ctx = getAudioContext();
  const numChannels = 1; // Mono
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
}


export const useAudioPlayer = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  // NEW: Add effect to handle visibility changes for mobile robustness
  useEffect(() => {
    const handleStateChange = () => {
      // Try to resume if visible and suspended
      if (document.visibilityState === 'visible') {
        const context = getAudioContext();
        if (context.state === 'suspended') {
          context.resume().catch(e => console.error("Failed to auto-resume context", e));
        }
      }
    };

    document.addEventListener('visibilitychange', handleStateChange);
    // 'focus' is a good fallback for when the window regains focus without visibility changing
    window.addEventListener('focus', handleStateChange);

    return () => {
      document.removeEventListener('visibilitychange', handleStateChange);
      window.removeEventListener('focus', handleStateChange);
    };
  }, []);

  const stop = useCallback(() => {
     if (sourceRef.current) {
        try { sourceRef.current.stop(); } catch(e) { /* stop can throw if already stopped or not started */ }
        sourceRef.current.disconnect();
        sourceRef.current = null;
     }
     setIsPlaying(false);
  }, []);

  // Effect to stop audio on component unmount
  useEffect(() => {
    return () => {
        stop();
    };
  }, [stop]);

  const play = useCallback(async (base64Pcm: string, sampleRate: number) => {
    const context = getAudioContext();

    // CRITICAL FIX FOR IOS: Resume context on every user gesture.
    // This handles cases where the browser suspends the audio context after inactivity.
    if (context.state === 'suspended') {
        try {
            await context.resume();
        } catch (e) {
            console.error("Failed to resume audio context:", e);
            throw new Error("Không thể tự động bật lại âm thanh. Hãy thử nhấn nút nghe lại một lần nữa.");
        }
    }
    
    // Stop any currently playing audio before starting a new one
    stop();

    return new Promise<void>(async (resolve, reject) => {
      try {
        setIsPlaying(true);

        const audioBytes = decode(base64Pcm);
        const audioBuffer = await decodePcmData(audioBytes, sampleRate);
        
        const source = context.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(context.destination);
        
        source.onended = () => {
          if (sourceRef.current === source) {
            sourceRef.current = null;
            setIsPlaying(false);
          }
          resolve();
        };

        source.start();
        sourceRef.current = source;

      } catch (error) {
        console.error("Failed to play audio:", error);
        setIsPlaying(false);
        if (sourceRef.current) {
          try { sourceRef.current.stop(); } catch(e) {}
          sourceRef.current = null;
        }
        reject(error);
      }
    });
  }, [stop]);


  return { play, stop, isPlaying };
};