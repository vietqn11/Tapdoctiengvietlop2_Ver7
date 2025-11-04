import React, { useState, useEffect } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import LessonSelectionScreen from './components/LessonSelectionScreen';
import ReadingScreen from './components/ReadingScreen';
import ResultsScreen from './components/ResultsScreen';
import HistoryScreen from './components/HistoryScreen';
import TeacherRecordingScreen from './components/TeacherRecordingScreen';
import { Page, User, Lesson, ReadingResult, SavedResult } from './types';
import { saveResultToGoogleSheet } from './services/googleSheetService';
import { unlockAudio } from './hooks/useAudioPlayer';
import AudioUnlocker from './components/AudioUnlocker';

type Theme = 'light' | 'dark';

const App: React.FC = () => {
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [currentPage, setCurrentPage] = useState<Page>(Page.Welcome);
  const [user, setUser] = useState<User | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [readingResult, setReadingResult] = useState<ReadingResult | null>(null);
  const [savedUsers, setSavedUsers] = useState<User[]>([]);
  const [savedResults, setSavedResults] = useState<SavedResult[]>([]);
  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('reading-app-theme') as Theme | null;
    if (savedTheme) return savedTheme;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
    }
    return 'light';
  });

  useEffect(() => {
    try {
      const storedUsers = localStorage.getItem('reading-app-users');
      if (storedUsers) {
        setSavedUsers(JSON.parse(storedUsers));
      }
      const storedResults = localStorage.getItem('reading-app-results');
      if (storedResults) {
        setSavedResults(JSON.parse(storedResults));
      }
    } catch (error) {
      console.error("Failed to load data from localStorage", error);
    }
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('reading-app-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const updateSavedUsers = (newUsers: User[]) => {
    setSavedUsers(newUsers);
    localStorage.setItem('reading-app-users', JSON.stringify(newUsers));
  };
  
  const updateSavedResults = (newResults: SavedResult[]) => {
    setSavedResults(newResults);
    localStorage.setItem('reading-app-results', JSON.stringify(newResults));
  }

  const handleStart = (name: string, className: string, apiKey: string, role: 'student' | 'teacher') => {
    const newUser: User = { name, className, apiKey: apiKey || undefined, role };
    const userExists = savedUsers.find(u => u.name === name && u.className === className && u.role === role);
    if (!userExists) {
      updateSavedUsers([...savedUsers, newUser]);
    }
    setUser(newUser);
    setCurrentPage(Page.LessonSelection);
  };
  
  const handleSelectUser = (selectedUser: User) => {
    // Ensure role exists for older saved users
    const userWithRole = { ...selectedUser, role: selectedUser.role || 'student' };
    setUser(userWithRole);
    setCurrentPage(Page.LessonSelection);
  };

  const handleDeleteUser = (userToDelete: User) => {
    const newUsers = savedUsers.filter(u => u.name !== userToDelete.name || u.className !== userToDelete.className || u.role !== userToDelete.role);
    updateSavedUsers(newUsers);
  };

  const handleGoToWelcome = () => {
    setUser(null);
    setSelectedLesson(null);
    setReadingResult(null);
    setCurrentPage(Page.Welcome);
  };

  const handleFinishReading = (result: ReadingResult) => {
    if (user && selectedLesson) {
        const newSavedResult: SavedResult = {
            user,
            lessonId: selectedLesson.id,
            lessonTitle: selectedLesson.title,
            timestamp: Date.now(),
            resultData: result
        };
        // Save to local storage
        updateSavedResults([...savedResults, newSavedResult]);
        // Save to Google Sheet
        if (user.role === 'student') {
          saveResultToGoogleSheet(newSavedResult);
        }
    }
    setReadingResult(result);
    setCurrentPage(Page.Results);
  };

  const handleTryAgain = () => {
    setReadingResult(null);
    setCurrentPage(Page.Reading);
  };

  const handleBackToLessons = () => {
    setSelectedLesson(null);
    setReadingResult(null);
    setCurrentPage(Page.LessonSelection);
  };

   const handleSelectLesson = (lesson: Lesson) => {
    setSelectedLesson(lesson);
    if (user?.role === 'teacher') {
      setCurrentPage(Page.TeacherRecording);
    } else {
      setCurrentPage(Page.Reading);
    }
  };
  
  const handleViewHistory = () => {
    setCurrentPage(Page.History);
  }

  const handleUnlockAudio = async () => {
    const success = await unlockAudio();
    if (success) {
      setIsAudioReady(true);
    } else {
      setAudioError("Không thể bật được âm thanh. Vui lòng kiểm tra cài đặt trình duyệt hoặc thử tải lại trang.");
    }
  };

  if (!isAudioReady) {
    return <AudioUnlocker onUnlocked={handleUnlockAudio} error={audioError} />;
  }

  const renderPage = () => {
    const welcomeScreen = <WelcomeScreen 
      onStart={handleStart} 
      savedUsers={savedUsers}
      onSelectUser={handleSelectUser}
      onDeleteUser={handleDeleteUser}
    />;

    const userResults = user ? savedResults.filter(r => r.user.name === user.name && r.user.className === user.className) : [];
    
    const lessonSelectionScreen = user ? <LessonSelectionScreen 
      user={user} 
      onSelectLesson={handleSelectLesson} 
      onSwitchUser={handleGoToWelcome} 
      onViewHistory={handleViewHistory}
      theme={theme}
      onToggleTheme={toggleTheme}
      savedResults={userResults}
    /> : welcomeScreen;

    switch (currentPage) {
      case Page.Welcome:
        return welcomeScreen;
      case Page.LessonSelection:
        return lessonSelectionScreen;
      case Page.Reading:
        if (!user || !selectedLesson) return lessonSelectionScreen;
        return <ReadingScreen user={user} lesson={selectedLesson} onFinish={handleFinishReading} onBack={handleBackToLessons} />;
      case Page.TeacherRecording:
        if (!user || !selectedLesson) return lessonSelectionScreen;
        return <TeacherRecordingScreen user={user} lesson={selectedLesson} onBack={handleBackToLessons} />;
      case Page.Results:
        if (!user || !selectedLesson || !readingResult) return lessonSelectionScreen;
        return <ResultsScreen user={user} result={readingResult} lesson={selectedLesson} onTryAgain={handleTryAgain} onChooseAnother={handleBackToLessons} />;
      case Page.History:
        if (!user) return lessonSelectionScreen;
        return <HistoryScreen results={userResults} onBack={handleBackToLessons} />;
      default:
        return welcomeScreen;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-4xl mx-auto">
        {renderPage()}
      </div>
    </div>
  );
};

export default App;
