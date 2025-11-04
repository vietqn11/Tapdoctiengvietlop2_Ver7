import React, { useState, useMemo } from 'react';
import { ReadingResult, Lesson, User, ReadingError } from '../types';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { generateTextToSpeech } from '../services/geminiService';
import SpeakerIcon from './icons/SpeakerIcon';
import Spinner from './Spinner';
import ScoreBar from './ScoreBar';
import ErrorIcon from './icons/ErrorIcon';
import Confetti from './Confetti';

interface ResultsScreenProps {
  user: User;
  result: ReadingResult;
  lesson: Lesson;
  onTryAgain: () => void;
  onChooseAnother: () => void;
}

const highlightErrorsInSentence = (sentence: string, errorsInSentence: ReadingError[]) => {
    const wordsToHighlight = errorsInSentence
        .map(e => e.originalWord)
        .filter((word): word is string => !!word);

    if (wordsToHighlight.length === 0) {
        return <span>{sentence}</span>;
    }

    const escapedWords = wordsToHighlight.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escapedWords.join('|')})`, 'gi');
    const parts = sentence.split(regex);

    return (
        <span>
            {parts.map((part, index) => {
                const isHighlight = wordsToHighlight.some(w => w.toLowerCase() === part.toLowerCase());
                return isHighlight ? (
                    <strong key={index} className="px-1 rounded" style={{ color: 'var(--c-primary)', backgroundColor: 'var(--c-primary-bg-light)' }}>{part}</strong>
                ) : (
                    <span key={index}>{part}</span>
                );
            })}
        </span>
    );
};

interface AudioCacheItem {
  loading: boolean;
  data: string | null;
  error: boolean;
}

const ResultsScreen: React.FC<ResultsScreenProps> = ({ user, result, lesson, onTryAgain, onChooseAnother }) => {
  const { play, isPlaying } = useAudioPlayer();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioCache, setAudioCache] = useState<Record<string, AudioCacheItem>>({});
  const showConfetti = result.scores.overall >= 8;

  const groupedErrors = useMemo(() => {
    const groups: Record<string, ReadingError[]> = {};
    result.errors.forEach((error) => {
      const sentence = error.contextSentence;
      if (!groups[sentence]) {
        groups[sentence] = [];
      }
      groups[sentence].push(error);
    });
    return groups;
  }, [result.errors]);
  
  const handlePlayAudio = async (id: string, sentence: string) => {
    const currentAudioState = audioCache[id];

    if (currentAudioState?.loading) return;

    setPlayingId(id);

    const playAudioData = async (data: string) => {
        try {
            await play(data, 24000); // AI audio is 24kHz
        } catch (e) {
            console.error("Playback error (results):", e);
            setAudioCache(prev => ({ ...prev, [id]: { ...prev[id], loading: false, error: true } }));
        }
    };
    
    if (currentAudioState?.data) {
        await playAudioData(currentAudioState.data);
        setPlayingId(null);
        return;
    }

    setAudioCache(prev => ({ ...prev, [id]: { loading: true, data: null, error: false } }));
    const audioData = await generateTextToSpeech(sentence, user.apiKey);

    if (audioData) {
        setAudioCache(prev => ({ ...prev, [id]: { loading: false, data: audioData, error: false } }));
        await playAudioData(audioData);
    } else {
        setAudioCache(prev => ({ ...prev, [id]: { loading: false, data: null, error: true } }));
    }

    setPlayingId(null);
  };

  return (
    <div className="p-8 rounded-3xl w-full animate-fade-in relative overflow-hidden" style={{ backgroundColor: 'var(--c-surface)', boxShadow: 'var(--shadow-lg)'}}>
      {showConfetti && <Confetti />}
      <h1 className="text-3xl font-extrabold mb-1" style={{ color: 'var(--c-text-header)' }}>Kết quả bài đọc</h1>
      <p className="text-sm font-semibold mb-6" style={{ color: 'var(--c-success-text-heading)' }}>✓ Cô đã lưu kết quả vào lịch sử rồi nhé.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 my-8">
        <div className="md:col-span-2">
            <h2 className="text-xl font-bold" style={{ color: 'var(--c-text-header)' }}>Nhận xét của cô giáo AI:</h2>
            <p className="text-lg mt-2 p-4 rounded-xl italic" style={{ backgroundColor: 'var(--c-surface-container)', color: 'var(--c-text-body)' }}>"{result.overallFeedback}"</p>
        </div>
        <ScoreBar label="Độ lưu loát" score={result.scores.fluency} />
        <ScoreBar label="Phát âm" score={result.scores.pronunciation} />
        <ScoreBar label="Độ chính xác" score={result.scores.accuracy} />
        <ScoreBar label="Điểm tổng kết" score={result.scores.overall} isOverall={true} />
      </div>

      {result.errorAnalysis && (
        <div className="mt-2 mb-8 p-4 border-l-4 rounded-r-lg" style={{ backgroundColor: 'var(--c-warning-bg)', borderColor: 'var(--c-warning-border)', color: 'var(--c-warning-text)' }}>
            <h4 className="font-bold flex items-center gap-2">💡 Mẹo của cô</h4>
            <p className="mt-1">{result.errorAnalysis}</p>
        </div>
      )}

      {result.errors.length > 0 && (
        <div>
          <h3 className="text-2xl font-bold mb-4" style={{ color: 'var(--c-text-header)' }}>Mình cùng sửa lỗi nhé</h3>
          <ul className="space-y-4">
            {Object.keys(groupedErrors).map((sentence) => {
              const errorsInSentence = groupedErrors[sentence];
              const id = `sent-group-${sentence}`;
              const audioState = audioCache[id];
              return (
              <li key={id} className="p-4 rounded-xl border" style={{ backgroundColor: 'var(--c-surface-container)', borderColor: 'var(--c-border)' }}>
                 <div className="flex justify-between items-start flex-wrap gap-2">
                    <p className="italic text-lg flex-grow" style={{ color: 'var(--c-text-body)' }}>
                        {highlightErrorsInSentence(sentence, errorsInSentence)}
                    </p>
                    <div className="flex-shrink-0">
                      {audioState?.error ? (
                        <span className="text-sm flex items-center gap-1.5" style={{ color: 'var(--c-danger-text)' }} aria-live="polite">
                            <ErrorIcon size={16} />
                            Lỗi âm thanh
                        </span>
                        ) : (
                        <button 
                            onClick={() => handlePlayAudio(id, sentence)} 
                            disabled={isPlaying && playingId !== id} // Disable other buttons while one is playing
                            className="flex items-center gap-1.5 text-sm hover:underline disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
                            style={{ color: 'var(--c-primary)'}}
                        >
                            {playingId === id ? <Spinner size="sm" /> : <SpeakerIcon size={16}/>} Nghe lại câu
                        </button>
                        )}
                    </div>
                </div>

                <div className="mt-3 pt-3 space-y-2" style={{ borderTop: `1px solid var(--c-border)`}}>
                    {errorsInSentence.map((error, errorIndex) => (
                        <div key={errorIndex} className="flex items-center flex-wrap gap-x-6 gap-y-1">
                            <div className="flex flex-col">
                                <span className="text-sm" style={{ color: 'var(--c-text-muted)' }}>Con đọc là</span>
                                <span className="font-bold text-lg" style={{ color: 'var(--c-danger-text)' }}>{error.studentWord || '(bỏ qua)'}</span>
                            </div>
                            <div className="flex flex-col">
                                <span className="text-sm" style={{ color: 'var(--c-text-muted)' }}>Đọc đúng là</span>
                                <span className="font-bold text-lg" style={{ color: 'var(--c-success-text-heading)' }}>{error.originalWord || '(thêm từ)'}</span>
                            </div>
                        </div>
                    ))}
                </div>
              </li>
            )})}
          </ul>
        </div>
      )}
      {result.errors.length === 0 && (
         <div className="text-center p-6 rounded-2xl border-2" style={{ backgroundColor: 'var(--c-success-bg)', borderColor: 'var(--c-success-border)' }}>
            <div className="text-5xl mb-2">🎉</div>
            <h3 className="text-2xl font-extrabold" style={{ color: 'var(--c-success-text-heading)' }}>Tuyệt vời!</h3>
            <p className="mt-2 font-semibold" style={{ color: 'var(--c-success-text-body)' }}>Con đã đọc rất tốt và không mắc lỗi nào. Cố gắng phát huy nhé!</p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-10">
        <button onClick={onChooseAnother} className="w-full sm:w-auto font-bold py-3 px-6 rounded-xl transition-transform transform btn-bounce" style={{ color: 'var(--c-text-body)', backgroundColor: 'var(--c-surface-container)', boxShadow: 'var(--shadow-sm)' }}>
          Chọn bài khác
        </button>
        <button onClick={onTryAgain} className="w-full sm:w-auto font-bold py-3 px-6 rounded-xl transition-transform transform btn-bounce" style={{ backgroundColor: 'var(--c-primary)', color: 'var(--c-primary-text)', boxShadow: 'var(--shadow-md)' }}>
          Con muốn đọc lại
        </button>
      </div>
    </div>
  );
};

export default ResultsScreen;