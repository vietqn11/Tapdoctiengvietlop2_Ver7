import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Lesson, User, ReadingResult } from '../types';
import { analyzeReading, generateTextToSpeech, getApiKey } from '../services/geminiService';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import SpeakerIcon from './icons/SpeakerIcon';
import MicIcon from './icons/MicIcon';
import StopIcon from './icons/StopIcon';
import Spinner from './Spinner';
import TeacherVoiceIcon from './icons/TeacherVoiceIcon';
import { getRecording } from '../services/cloudStorageService';

interface ReadingScreenProps {
  user: User;
  lesson: Lesson;
  onFinish: (result: ReadingResult) => void;
  onBack: () => void;
}

type TeacherAudioStatus = {
    status: 'checking' | 'found' | 'not_found' | 'error';
    audioPcm: string | null;
};

// Helper function to encode audio bytes to base64, avoiding call stack errors.
function encode(bytes: Uint8Array): string {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = Math.max(-32768, Math.min(32767, data[i] * 32768));
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
}

const ReadingScreen: React.FC<ReadingScreenProps> = ({ user, lesson, onFinish, onBack }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Audio states
  const [teacherAudio, setTeacherAudio] = useState<TeacherAudioStatus>({ status: 'checking', audioPcm: null });
  const [isGeneratingAiAudio, setIsGeneratingAiAudio] = useState(false);
  const [generatedAiAudio, setGeneratedAiAudio] = useState<string | null>(null);

  const { play, isPlaying } = useAudioPlayer();
  const [playingType, setPlayingType] = useState<'teacher' | 'ai' | null>(null);

  const isTeacherAudioPlaying = isPlaying && playingType === 'teacher';
  const isAiSamplePlaying = isPlaying && playingType === 'ai';

  const transcriptRef = useRef<string>('');
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  useEffect(() => {
    setGeneratedAiAudio(null);
    setTeacherAudio({ status: 'checking', audioPcm: null });
    const checkTeacherRecording = async () => {
        try {
            const pcmData = await getRecording(lesson.id);
            if (pcmData) {
                setTeacherAudio({ status: 'found', audioPcm: pcmData });
            } else {
                setTeacherAudio({ status: 'not_found', audioPcm: null });
            }
        } catch (e) {
            console.error("Failed to check for teacher recording:", e);
            setTeacherAudio({ status: 'error', audioPcm: null });
        }
    };
    checkTeacherRecording();
  }, [lesson.id]);

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Trình duyệt của bạn không hỗ trợ ghi âm.');
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream; 
      transcriptRef.current = '';
      setIsRecording(true);
      setError(null);
      
      const keyToUse = user.apiKey || getApiKey();
      if (!keyToUse) {
        throw new Error('Không tìm thấy API Key. Vui lòng cung cấp API Key cá nhân.');
      }
      const ai = new GoogleGenAI({ apiKey: keyToUse });

      sessionPromiseRef.current = ai.live.connect({
          model: 'gemini-2.5-flash-native-audio-preview-09-2025',
          callbacks: {
              onopen: () => {
                  audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                  mediaStreamSourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
                  scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                  scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                      const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                      const pcmBlob = createBlob(inputData);
                      sessionPromiseRef.current!.then((session) => {
                         session.sendRealtimeInput({ media: pcmBlob });
                      });
                  };
                  mediaStreamSourceRef.current.connect(scriptProcessorRef.current);
                  scriptProcessorRef.current.connect(audioContextRef.current.destination);
              },
              onmessage: (message: LiveServerMessage) => {
                  if (message.serverContent?.inputTranscription) {
                      transcriptRef.current += message.serverContent.inputTranscription.text;
                  }
              },
              onerror: (e) => {
                console.error("Live API Connection Error:", e);
                setError('Lỗi kết nối ghi âm. Vui lòng kiểm tra đường truyền mạng và thử lại.');
              },
              onclose: (e) => {},
          },
          config: {
              inputAudioTranscription: {},
              responseModalities: [Modality.AUDIO],
          },
      });

    } catch (err) {
      console.error(err);
      let friendlyError = 'Đã có lỗi xảy ra khi cố gắng bắt đầu ghi âm.';
      if (err instanceof Error) {
        if (err.message === 'Trình duyệt của bạn không hỗ trợ ghi âm.' || err.message === 'Không tìm thấy API Key. Vui lòng cung cấp API Key cá nhân.') {
            friendlyError = err.message;
        } else {
            switch (err.name) {
              case 'NotFoundError':
              case 'DevicesNotFoundError':
                friendlyError = 'Không tìm thấy micro. Vui lòng kiểm tra xem micro của bạn đã được kết nối và bật chưa nhé.';
                break;
              case 'NotAllowedError':
              case 'PermissionDeniedError':
                friendlyError = 'Bạn đã chặn quyền truy cập micro. Vui lòng cấp quyền sử dụng micro trong cài đặt của trình duyệt để bắt đầu đọc bài.';
                break;
              case 'AbortError':
                friendlyError = 'Không thể bắt đầu ghi âm do lỗi từ trình duyệt hoặc hệ điều hành.';
                break;
              default:
                friendlyError = 'Không thể truy cập micro. Vui lòng kiểm tra lại thiết bị và quyền truy cập.';
            }
        }
      }
      setError(friendlyError);
      setIsRecording(false);
    }
  };

    const stopRecordingAndAnalyze = useCallback(async () => {
      setIsRecording(false);
      setIsAnalyzing(true);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      if (scriptProcessorRef.current) scriptProcessorRef.current.disconnect();
      if (mediaStreamSourceRef.current) mediaStreamSourceRef.current.disconnect();
      scriptProcessorRef.current = null;
      mediaStreamSourceRef.current = null;
      
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          await audioContextRef.current.close();
      }
      
      if (sessionPromiseRef.current) {
          const session = await sessionPromiseRef.current;
          session.close();
          sessionPromiseRef.current = null;
      }
      
      setTimeout(async () => {
        const finalTranscript = transcriptRef.current.trim();
        const originalWordCount = lesson.text.split(/\s+/).filter(Boolean).length;
        const studentWordCount = finalTranscript.split(/\s+/).filter(Boolean).length;

        if (originalWordCount > 0 && studentWordCount < originalWordCount * 0.5) {
            onFinish({
                scores: { accuracy: 0, fluency: 0, pronunciation: 0, overall: 0 },
                overallFeedback: "Con ơi, con mới đọc được một chút thôi à. Hãy cố gắng đọc hết bài để cô chấm điểm cho con nhé! Cố lên nào! 💪",
                errors: []
            });
            setIsAnalyzing(false);
            return;
        }
        
        if (finalTranscript) {
          let result = await analyzeReading(lesson.text, finalTranscript, user.apiKey);
          if (result) {
            const normalize = (word: string | null) => word ? word.toLowerCase().trim().replace(/[.,!?]/g, '') : '';
            result.errors = result.errors.filter(error => {
                if (error.type === 'skipped' || error.type === 'added') return true;
                return normalize(error.originalWord) !== normalize(error.studentWord);
            });
            onFinish(result);
          } else {
            setError("Rất tiếc, đã có lỗi xảy ra khi AI chấm điểm. Con vui lòng thử lại nhé.");
          }
        } else {
          onFinish({
            scores: { accuracy: 0, fluency: 0, pronunciation: 0, overall: 0 },
            overallFeedback: "Không ghi nhận được giọng đọc. Con hãy thử đọc to và rõ hơn nhé.",
            errors: []
          });
        }
        setIsAnalyzing(false);
      }, 500);

    }, [lesson.text, onFinish, user.apiKey]);

  const isAnyAudioBusy = isPlaying || isGeneratingAiAudio;

  const handlePlayTeacherAudio = async () => {
    if (!teacherAudio.audioPcm || isAnyAudioBusy) return;
    setError(null);
    setPlayingType('teacher');
    try {
        await play(teacherAudio.audioPcm, 16000); // Teacher recordings are standardized to 16kHz
    } catch(e) {
        console.error("Playback error (teacher):", e);
        setError("Lỗi: Không thể phát giọng đọc của cô giáo. Vui lòng thử lại.");
    } finally {
        setPlayingType(null);
    }
  };
  
  const handlePlayAiAudio = async () => {
    if (isAnyAudioBusy) return;
    setError(null);

    const playAudioData = async (data: string) => {
        setPlayingType('ai');
        try {
            await play(data, 24000); // AI TTS is 24kHz
        } catch(e) {
            console.error("Playback error (AI):", e);
            setError("Lỗi: Không thể phát giọng đọc của AI. Vui lòng thử lại.");
        } finally {
            setPlayingType(null);
        }
    }

    if (generatedAiAudio) {
        await playAudioData(generatedAiAudio);
        return;
    }
    
    setIsGeneratingAiAudio(true);
    try {
        const audioData = await generateTextToSpeech(lesson.text, user.apiKey);
        if (audioData) {
            setGeneratedAiAudio(audioData);
            await playAudioData(audioData);
        } else {
            setError("Không thể tạo giọng đọc mẫu. Vui lòng thử lại.");
        }
    } catch (e) {
        setError("Có lỗi xảy ra khi tạo giọng đọc mẫu.");
    } finally {
        setIsGeneratingAiAudio(false);
    }
  };

  const renderTeacherAudioControl = () => {
    switch (teacherAudio.status) {
        case 'checking':
            return (
                <button disabled className="flex-1 flex items-center justify-center gap-3 font-semibold py-3 px-6 rounded-xl opacity-70" style={{ color: 'var(--c-text-body)', backgroundColor: 'var(--c-surface-container)' }}>
                    <Spinner size="sm"/> Đang tìm giọng đọc của cô...
                </button>
            );
        case 'found':
            return (
                <button
                    onClick={handlePlayTeacherAudio}
                    disabled={isAnyAudioBusy || isRecording}
                    className="flex-1 flex items-center justify-center gap-3 font-bold py-3 px-6 rounded-xl transition-transform transform disabled:opacity-60 disabled:scale-100 btn-bounce"
                    style={{ color: 'var(--c-accent)', backgroundColor: 'var(--c-accent-bg-light)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <TeacherVoiceIcon />
                    <span>{isTeacherAudioPlaying ? "Đang phát..." : "Nghe cô giáo đọc"}</span>
                </button>
            );
        case 'error':
             return (
                <div className="flex-1 text-sm p-3 rounded-xl text-center" style={{ backgroundColor: 'var(--c-warning-bg)', color: 'var(--c-warning-text)'}}>
                    Lỗi khi tải giọng đọc của cô.
                </div>
            )
        case 'not_found':
        default:
            return null;
    }
  }

  return (
    <div className="p-8 rounded-3xl w-full animate-fade-in" style={{ backgroundColor: 'var(--c-surface)', boxShadow: 'var(--shadow-lg)'}}>
        <button onClick={onBack} className="text-sm font-bold hover:underline mb-4" style={{ color: 'var(--c-primary)' }}>&larr; Chọn bài khác</button>
      <h1 className="text-3xl font-extrabold mb-2" style={{ color: 'var(--c-text-header)' }}>{lesson.title}</h1>
      <div className="border p-6 rounded-2xl my-6 max-h-60 overflow-y-auto" style={{ backgroundColor: 'var(--c-surface-container)', borderColor: 'var(--c-border)' }}>
        <p className="text-lg leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--c-text-body)' }}>{lesson.text}</p>
      </div>

      {error && <div className="border-l-4 p-4 mb-4 rounded-r-lg" style={{ backgroundColor: 'var(--c-danger-bg)', borderColor: 'var(--c-danger-border)', color: 'var(--c-danger-text)'}} role="alert"><p>{error}</p></div>}
      
      <div className="flex flex-col items-center justify-center gap-6 mt-8">
        <div className="w-full max-w-xs">
          {!isRecording ? (
            <button 
              onClick={startRecording}
              disabled={isAnyAudioBusy || isAnalyzing}
              className={`flex items-center justify-center gap-3 w-full font-bold py-3 px-8 rounded-xl text-lg transition-transform transform disabled:opacity-60 disabled:scale-100 btn-bounce ${!isAnyAudioBusy && !isAnalyzing ? 'animate-pulse-slow' : ''}`}
              style={{ backgroundColor: 'var(--c-primary)', color: 'var(--c-primary-text)', boxShadow: 'var(--shadow-md)' }}
            >
              <MicIcon />
              <span>Bắt đầu đọc</span>
            </button>
          ) : (
            <button 
              onClick={stopRecordingAndAnalyze}
              className="flex items-center justify-center gap-3 w-full text-white font-bold py-3 px-8 rounded-xl text-lg transition-transform transform btn-bounce animate-shake"
              style={{backgroundColor: 'var(--c-danger-button)', color: 'white', boxShadow: 'var(--shadow-md)'}}
            >
              <StopIcon />
              <span>Dừng & Chấm điểm</span>
            </button>
          )}
        </div>

        <div className="relative w-full">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full" style={{ borderTop: `1px solid var(--c-border)`}} />
            </div>
            <div className="relative flex justify-center">
                <span className="px-2 text-sm" style={{ backgroundColor: 'var(--c-surface)', color: 'var(--c-text-muted)'}}>Hoặc nghe đọc mẫu</span>
            </div>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full">
            {renderTeacherAudioControl()}
            <button
                onClick={handlePlayAiAudio}
                disabled={isAnyAudioBusy || isRecording || teacherAudio.status === 'checking' }
                className="flex-1 flex items-center justify-center gap-3 font-bold py-3 px-6 rounded-xl transition-transform transform disabled:opacity-60 disabled:scale-100 btn-bounce"
                style={{ color: 'var(--c-text-body)', backgroundColor: 'var(--c-surface-container)', boxShadow: 'var(--shadow-sm)' }}
            >
                {isGeneratingAiAudio ? <Spinner size="sm"/> : <SpeakerIcon />}
                <span>{isGeneratingAiAudio ? "AI đang đọc..." : isAiSamplePlaying ? "Đang phát..." : "Nghe AI đọc"}</span>
            </button>
        </div>
      </div>

      {isAnalyzing && (
        <div className="mt-8 text-center flex flex-col items-center">
            <Spinner />
            <p className="mt-2" style={{ color: 'var(--c-text-muted)' }}>Cô giáo AI đang lắng nghe và chấm điểm...</p>
        </div>
      )}
    </div>
  );
};

export default ReadingScreen;