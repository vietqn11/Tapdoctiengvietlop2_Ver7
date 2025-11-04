import React from 'react';

interface AudioUnlockerProps {
  onUnlocked: () => void;
  error?: string;
}

const AudioUnlocker: React.FC<AudioUnlockerProps> = ({ onUnlocked, error }) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center p-8 animate-fade-in" style={{ backgroundColor: 'var(--c-surface)'}}>
        <div className="text-6xl mb-6">👋</div>
      <h1 className="text-3xl font-extrabold mb-4" style={{ color: 'var(--c-text-header)' }}>Chào mừng đến với Luyện Đọc!</h1>
      <p className="mb-8 max-w-md" style={{ color: 'var(--c-text-body)' }}>
        Để ứng dụng hoạt động tốt nhất, đặc biệt là trên iPhone/iPad, con hãy nhấn vào nút bên dưới để bật âm thanh nhé.
      </p>
      <button 
        onClick={onUnlocked}
        className="text-white font-bold py-4 px-8 rounded-xl text-lg transition-transform transform btn-bounce animate-pulse-slow"
        style={{ backgroundColor: 'var(--c-primary)', color: 'var(--c-primary-text)', boxShadow: 'var(--shadow-lg)' }}
      >
        Bắt đầu nào!
      </button>
      {error && (
        <p className="mt-6 font-semibold p-3 rounded-lg" style={{ color: 'var(--c-danger-text)', backgroundColor: 'var(--c-danger-bg)' }}>{error}</p>
      )}
    </div>
  );
};

export default AudioUnlocker;