import React, { useState, useEffect } from 'react';
import { User, Lesson, SavedResult } from '../types';
import { LESSONS } from '../constants/lessons';
import BookOpenIcon from './icons/BookOpenIcon';
import Spinner from './Spinner';
import { getSuggestion } from '../services/geminiService';
import HistoryIcon from './icons/HistoryIcon';
import TeacherVoiceIcon from './icons/TeacherVoiceIcon';
import { listRecordedLessons } from '../services/cloudStorageService';
import SunIcon from './icons/SunIcon';
import MoonIcon from './icons/MoonIcon';

interface LessonSelectionScreenProps {
  user: User;
  onSelectLesson: (lesson: Lesson) => void;
  onSwitchUser: () => void;
  onViewHistory: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  savedResults: SavedResult[];
}

const lessonsVol1 = LESSONS.filter(l => l.volume === 1);
const lessonsVol2 = LESSONS.filter(l => l.volume === 2);

const LessonSelectionScreen: React.FC<LessonSelectionScreenProps> = ({ user, onSelectLesson, onSwitchUser, onViewHistory, theme, onToggleTheme, savedResults }) => {
    const [suggestion, setSuggestion] = useState('');
    const [isLoadingSuggestion, setIsLoadingSuggestion] = useState(false);
    const [customRecordings, setCustomRecordings] = useState<Set<string>>(new Set());
    const [isLoadingRecordings, setIsLoadingRecordings] = useState(true);

    useEffect(() => {
        const fetchRecordings = async () => {
            setIsLoadingRecordings(true);
            const recorded = await listRecordedLessons();
            setCustomRecordings(recorded);
            setIsLoadingRecordings(false);
        };
        fetchRecordings();
    }, []);

    const handleGetSuggestion = async () => {
        setIsLoadingSuggestion(true);
        setSuggestion('');
        const result = await getSuggestion(user.name, LESSONS, savedResults, user.apiKey);
        setSuggestion(result);
        setIsLoadingSuggestion(false);
    }
    
    const renderLessonList = (lessons: Lesson[]) => (
       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {lessons.map(lesson => (
          <button 
            key={lesson.id} 
            onClick={() => onSelectLesson(lesson)} 
            className="p-6 rounded-2xl text-left transition-all duration-300 transform hover:-translate-y-2 relative"
            style={{ backgroundColor: 'var(--c-surface)', boxShadow: 'var(--shadow-md)', border: '1px solid var(--c-border)' }}
          >
            {customRecordings.has(lesson.id) && (
                <div className="absolute top-3 right-3" title="Bài này đã có giọng đọc của giáo viên">
                    <TeacherVoiceIcon />
                </div>
            )}
            <div className="flex items-start space-x-4">
              <div className="flex-shrink-0 p-3 rounded-full" style={{ backgroundColor: 'var(--c-primary)', color: 'white' }}>
                <BookOpenIcon />
              </div>
              <div>
                <h2 className="text-lg font-extrabold" style={{ color: 'var(--c-text-header)' }}>{lesson.title}</h2>
                <p className="text-sm mt-1 line-clamp-2" style={{ color: 'var(--c-text-muted)' }}>{lesson.text}</p>
                 <div className="mt-3 flex items-center gap-1 text-sm font-bold" style={{ color: 'var(--c-secondary)' }}>
                    {'★'.repeat(lesson.level)}{'☆'.repeat(3 - lesson.level)}
                 </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    );

  return (
    <div className="p-8 rounded-3xl w-full animate-fade-in" style={{ backgroundColor: 'var(--c-surface)', boxShadow: 'var(--shadow-lg)'}}>
        <div className="flex justify-between items-start mb-6 gap-2 flex-wrap">
            <div>
                 {user.role === 'teacher' ? (
                    <>
                        <h1 className="text-2xl md:text-3xl font-extrabold" style={{ color: 'var(--c-text-header)' }}>Chào cô <span style={{ color: 'var(--c-accent)'}}>{user.name}</span>!</h1>
                        <p className="mt-1" style={{ color: 'var(--c-text-muted)' }}>Hãy chọn bài để ghi âm giọng đọc mẫu cho học sinh nhé.</p>
                    </>
                 ) : (
                    <>
                        <h1 className="text-2xl md:text-3xl font-extrabold" style={{ color: 'var(--c-text-header)' }}>Chào <span style={{ color: 'var(--c-accent)'}}>{user.name}</span>!</h1>
                        <p className="mt-1" style={{ color: 'var(--c-text-muted)' }}>Mình cùng luyện đọc bài mới nhé!</p>
                    </>
                 )}
            </div>
            <div className="flex-shrink-0 flex items-center gap-2">
                {user.role === 'student' && (
                    <button onClick={onViewHistory} className="text-sm font-semibold py-2 px-4 rounded-lg transition flex items-center justify-center gap-2 btn-bounce" style={{ backgroundColor: 'var(--c-surface-container)', color: 'var(--c-text-body)', boxShadow: 'var(--shadow-sm)'}}>
                        <HistoryIcon />
                        <span>Lịch sử đọc</span>
                    </button>
                )}
                <button onClick={onSwitchUser} className="text-sm font-semibold py-2 px-4 rounded-lg transition btn-bounce" style={{ backgroundColor: 'var(--c-surface-container)', color: 'var(--c-text-body)', boxShadow: 'var(--shadow-sm)'}}>
                  Đổi hồ sơ
                </button>
                 <div className="relative group">
                    <button onClick={onToggleTheme} title="Đổi giao diện Sáng/Tối" className="text-sm font-semibold p-2.5 rounded-lg transition btn-bounce" style={{ backgroundColor: 'var(--c-surface-container)', color: 'var(--c-text-body)', boxShadow: 'var(--shadow-sm)' }}>
                        {theme === 'light' ? <MoonIcon /> : <SunIcon />}
                    </button>
                    <div className="absolute bottom-full mb-2 w-max max-w-xs -translate-x-1/2 left-1/2 bg-slate-800 text-white text-xs rounded-md py-1 px-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        Vào buổi tối, con nên dùng chế độ này để bảo vệ mắt nhé!
                        <svg className="absolute text-slate-800 h-2 w-full left-0 top-full" x="0px" y="0px" viewBox="0 0 255 255"><polygon className="fill-current" points="0,0 127.5,127.5 255,0"/></svg>
                    </div>
                </div>
            </div>
        </div>
      
        {user.role === 'teacher' && (
             <div className="p-4 rounded-xl mb-8" style={{ backgroundColor: 'var(--c-primary-bg-light)'}}>
                <p className="text-sm" style={{ color: 'var(--c-text-header)' }}>💡 Mẹo: Các bản ghi âm của cô sẽ được lưu vào Google Drive và tất cả học sinh đều có thể nghe được, dù các em dùng thiết bị khác.</p>
             </div>
        )}

      {user.role === 'student' && (
        <div className="p-4 rounded-xl mb-8 relative" style={{ backgroundColor: 'var(--c-primary-bg-light)' }}>
            <div className="absolute -left-2 -top-2 text-3xl">💬</div>
            <div className="ml-8">
                <div className="flex items-center justify-between">
                    <div className="text-sm" style={{ color: 'var(--c-text-body)' }}>
                        {isLoadingSuggestion && <div className="flex items-center gap-2"><Spinner size="sm"/> Cô đang nghĩ xem...</div>}
                        {suggestion && (
                            <p className="font-semibold" style={{ color: 'var(--c-text-header)' }}>
                            {suggestion.split(/\*\*(.*?)\*\*/g).map((part, i) =>
                                i % 2 === 1 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>
                            )}
                            </p>
                        )}
                        {!suggestion && !isLoadingSuggestion && <p>Hôm nay đọc bài nào nhỉ?</p>}
                    </div>
                    <button onClick={handleGetSuggestion} disabled={isLoadingSuggestion} className="whitespace-nowrap font-bold hover:text-blue-800 disabled:opacity-50 text-sm transition btn-bounce" style={{ color: 'var(--c-primary)' }}>
                        Cô gợi ý nhé!
                    </button>
                </div>
            </div>
        </div>
      )}
      
        {isLoadingRecordings ? (
            <div className="text-center py-20">
                <Spinner />
                <p className="mt-4 font-semibold" style={{ color: 'var(--c-text-muted)' }}>Đang kiểm tra giọng đọc của cô giáo...</p>
            </div>
        ) : (
            <div>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl font-bold border-b-2 pb-2 w-full" style={{ color: 'var(--c-primary)', borderColor: 'var(--c-border)' }}>Sách Tiếng Việt 2 - Tập 1</h2>
                </div>
                {renderLessonList(lessonsVol1)}

                <h2 className="text-2xl font-bold mt-10 mb-4 border-b-2 pb-2" style={{ color: 'var(--c-primary)', borderColor: 'var(--c-border)' }}>Sách Tiếng Việt 2 - Tập 2</h2>
                {renderLessonList(lessonsVol2)}
            </div>
        )}
    </div>
  );
};

export default LessonSelectionScreen;
