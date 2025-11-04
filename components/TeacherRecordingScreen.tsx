import React, { useState, useEffect, useRef } from 'react';
import { Lesson, User } from '../types';
import { saveRecording, getRecording, deleteRecording } from '../services/cloudStorageService';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import StopIcon from './icons/StopIcon';
import PlayIcon from './icons/PlayIcon';
import RecordIcon from './icons/RecordIcon';
import Spinner from './Spinner';
import TrashIcon from './icons/TrashIcon';
import SaveIcon from './icons/SaveIcon';

interface TeacherRecordingScreenProps {
  user: User;
  lesson: Lesson;
  onBack: () => void;
}

type Status = 'checking' | 'idle' | 'recording' | 'recorded' | 'playing' | 'saving' | 'deleting' | 'error';

// Helper function to encode audio bytes to base64.
function encode(bytes: Uint8Array): string {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

const TeacherRecordingScreen: React.FC<TeacherRecordingScreenProps> = ({ user, lesson, onBack }) => {
  const [status, setStatus] = useState<Status>('checking');
  const [recordedPcm, setRecordedPcm] = useState<string | null>(null);
  const [error, setError] = useState('');
  
  const { play, stop, isPlaying } = useAudioPlayer();

  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const streamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcmBufferRef = useRef<Float32Array[]>([]);

  const isFreshRecording = useRef<boolean>(false);

  useEffect(() => {
    if (isPlaying) {
        setStatus('playing');
    } else if (status === 'playing') {
        setStatus('recorded');
    }
  }, [isPlaying, status]);

  useEffect(() => {
    const checkExisting = async () => {
        setStatus('checking');
        try {
            const existingPcm = await getRecording(lesson.id);
            if (existingPcm) {
                setRecordedPcm(existingPcm);
                setStatus('recorded');
            } else {
                setStatus('idle');
            }
        } catch(e) {
            setError(e instanceof Error ? e.message : 'Lỗi khi kiểm tra file ghi âm.');
            setStatus('error');
        }
    };
    checkExisting();

    return () => {
      stop();
      cleanupRecorder();
    };
  }, [lesson.id, stop]);


  const cleanupRecorder = () => {
    if (scriptProcessorRef.current) scriptProcessorRef.current.disconnect();
    if (streamSourceRef.current) streamSourceRef.current.disconnect();
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close();
    }
    if(streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    scriptProcessorRef.current = null;
    streamSourceRef.current = null;
    audioContextRef.current = null;
    streamRef.current = null;
    pcmBufferRef.current = [];
  };

  const startRecording = async () => {
    cleanupRecorder();
    setError('');
    setStatus('recording');
    setRecordedPcm(null);
    isFreshRecording.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const context = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = context;

      streamSourceRef.current = context.createMediaStreamSource(stream);
      const scriptProcessor = context.createScriptProcessor(4096, 1, 1);
      scriptProcessorRef.current = scriptProcessor;
      
      scriptProcessor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0).slice();
        pcmBufferRef.current.push(inputData);
      };
      
      streamSourceRef.current.connect(scriptProcessor);
      scriptProcessor.connect(context.destination);
    } catch (err) {
      console.error("Error starting recording:", err);
      let friendlyError = 'Đã có lỗi xảy ra khi cố gắng bắt đầu ghi âm.';
      if (err instanceof Error) {
        switch (err.name) {
          case 'NotFoundError':
          case 'DevicesNotFoundError':
            friendlyError = 'Không tìm thấy micro. Vui lòng kiểm tra xem micro đã được kết nối và bật chưa nhé.';
            break;
          case 'NotAllowedError':
          case 'PermissionDeniedError':
            friendlyError = 'Bạn đã chặn quyền truy cập micro. Vui lòng cấp quyền sử dụng micro trong cài đặt của trình duyệt để tiếp tục.';
            break;
          default:
            friendlyError = 'Không thể truy cập micro. Vui lòng kiểm tra lại thiết bị và quyền truy cập.';
        }
      }
      setError(friendlyError);
      setStatus('error');
    }
  };

  const stopRecording = () => {
    if (status !== 'recording') return;

    const totalLength = pcmBufferRef.current.reduce((acc, val) => acc + val.length, 0);
    const concatenated = new Float32Array(totalLength);
    let offset = 0;
    for (const buffer of pcmBufferRef.current) {
        concatenated.set(buffer, offset);
        offset += buffer.length;
    }
    
    const l = concatenated.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = Math.max(-32768, Math.min(32767, concatenated[i] * 32768));
    }
    const base64Pcm = encode(new Uint8Array(int16.buffer));
    setRecordedPcm(base64Pcm);
    isFreshRecording.current = true;
    setStatus('recorded');
    cleanupRecorder();
  };
  
  const playRecording = async () => {
    if (recordedPcm && !isPlaying) {
      try {
        await play(recordedPcm, 16000);
      } catch (e) {
        setError("Lỗi khi phát lại âm thanh.");
        setStatus('error');
      }
    }
  };

  const stopPlayback = () => {
     stop();
  };

  const handleSave = async () => {
      if (!recordedPcm || !isFreshRecording.current) return;
      setStatus('saving');
      try {
          await saveRecording(lesson.id, recordedPcm);
          isFreshRecording.current = false;
          setStatus('recorded');
      } catch (err) {
          setError(err instanceof Error ? err.message : 'Lỗi không xác định khi lưu.');
          setStatus('error');
      }
  };

  const handleDelete = async () => {
      setStatus('deleting');
      try {
        await deleteRecording(lesson.id);
        setRecordedPcm(null);
        isFreshRecording.current = false;
        setStatus('idle');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Lỗi không xác định khi xóa.');
        setStatus('error');
      }
  }
  
  const getStatusMessage = () => {
    switch(status) {
        case 'checking': return "Đang kiểm tra giọng đọc đã lưu...";
        case 'recording': return "Đang ghi âm, cô hãy bắt đầu đọc...";
        case 'recorded': 
            if (recordedPcm && !isFreshRecording.current) return "Đã lưu! Cô có thể nghe lại, ghi lại hoặc xóa.";
            return "Đã ghi xong! Cô có thể nghe lại, lưu hoặc ghi lại từ đầu.";
        case 'playing': return "Đang phát lại bản ghi âm...";
        case 'saving': return "Đang lưu giọng đọc lên Google Drive...";
        case 'deleting': return "Đang xóa giọng đọc...";
        case 'error': return error;
        default: return "Sẵn sàng ghi âm giọng đọc mẫu cho bài này.";
    }
  }
  
  const isBusy = status === 'recording' || status === 'playing' || status === 'saving' || status === 'deleting' || status === 'checking';

  return (
    <div className="p-8 rounded-3xl w-full animate-fade-in" style={{ backgroundColor: 'var(--c-surface)', boxShadow: 'var(--shadow-lg)'}}>
        <button onClick={onBack} className="text-sm font-bold hover:underline mb-4" style={{ color: 'var(--c-primary)' }}>&larr; Quay lại chọn bài</button>
      <h1 className="text-3xl font-extrabold mb-2" style={{ color: 'var(--c-text-header)' }}>Ghi âm: {lesson.title}</h1>
      <div className="border p-6 rounded-2xl my-6 max-h-60 overflow-y-auto" style={{ backgroundColor: 'var(--c-surface-container)', borderColor: 'var(--c-border)' }}>
        <p className="text-lg leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--c-text-body)' }}>{lesson.text}</p>
      </div>

      <div className={`p-4 rounded-xl text-center font-semibold mb-6 transition-colors ${status === 'error' ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-800'}`}
        style={{
            backgroundColor: status === 'error' ? 'var(--c-danger-bg)' : 'var(--c-primary-bg-light)',
            color: status === 'error' ? 'var(--c-danger-text)' : 'var(--c-text-header)',
        }}
      >
          {isBusy && status !== 'recording' && status !== 'playing' ? <div className="flex justify-center items-center gap-2"><Spinner size="sm" /> <span>{getStatusMessage()}</span></div> : getStatusMessage()}
      </div>
      
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8 min-h-[52px]">
        {status === 'idle' && (
           <button disabled={isBusy} onClick={startRecording} className="flex items-center justify-center gap-3 w-full sm:w-auto text-white font-bold py-3 px-8 rounded-xl transition-transform transform btn-bounce disabled:opacity-50" style={{ backgroundColor: 'var(--c-danger-button)', color: 'white' }}>
                <RecordIcon />
                <span>Bắt đầu ghi âm</span>
            </button>
        )}
        
        {status === 'recording' && (
            <button onClick={stopRecording} className="flex items-center justify-center gap-3 w-full sm:w-auto text-white font-bold py-3 px-8 rounded-xl transition-transform transform btn-bounce animate-shake" style={{ backgroundColor: 'var(--c-danger-button)', color: 'white' }}>
                <StopIcon />
                <span>Dừng ghi âm</span>
            </button>
        )}
        
        { (status === 'recorded' || status === 'playing' || (status === 'error' && recordedPcm)) &&
            <>
                <button disabled={isBusy} onClick={status === 'playing' ? stopPlayback : playRecording} className="flex items-center justify-center gap-3 w-full sm:w-auto font-bold py-3 px-6 rounded-xl transition-transform transform btn-bounce disabled:opacity-50" style={{ backgroundColor: 'var(--c-surface-container)', color: 'var(--c-text-body)' }}>
                    {status === 'playing' ? <StopIcon/> : <PlayIcon />}
                    <span>{status === 'playing' ? 'Dừng' : 'Nghe lại'}</span>
                </button>
                
                {isFreshRecording.current ? (
                    <button onClick={handleSave} disabled={isBusy} className="flex items-center justify-center gap-3 w-full sm:w-auto font-bold py-3 px-8 rounded-xl transition-transform transform btn-bounce disabled:opacity-50" style={{ backgroundColor: 'var(--c-primary)', color: 'var(--c-primary-text)'}}>
                        <SaveIcon />
                        <span>Lưu vào Drive</span>
                    </button>
                ) : (
                     <button onClick={handleDelete} disabled={isBusy} className="flex items-center justify-center gap-3 w-full sm:w-auto font-bold py-3 px-6 rounded-xl transition-transform transform btn-bounce disabled:opacity-50" style={{ backgroundColor: 'var(--c-danger-bg)', color: 'var(--c-danger-text)' }}>
                        <TrashIcon />
                        <span>Xóa giọng đọc đã lưu</span>
                    </button>
                )}

                <button disabled={isBusy} onClick={startRecording} className="text-sm font-semibold py-2 px-4 rounded-xl hover:bg-slate-100 disabled:opacity-50" style={{ color: 'var(--c-text-muted)', backgroundColor: 'transparent' }}>
                    Ghi lại từ đầu
                </button>
            </>
        }

      </div>
    </div>
  );
};

export default TeacherRecordingScreen;