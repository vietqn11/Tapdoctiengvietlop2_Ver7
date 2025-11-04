import React from 'react';

interface ScoreBarProps {
  label: string;
  score: number;
  maxScore?: number;
  isOverall?: boolean;
}

const ScoreBar: React.FC<ScoreBarProps> = ({ label, score, maxScore = 10, isOverall = false }) => {
  const percentage = (score / maxScore) * 100;

  const getColors = (s: number) => {
    if (s >= 8) return { bg: 'var(--c-success-score)', text: 'var(--c-success-text-heading)' };
    if (s >= 5) return { bg: 'var(--c-secondary)', text: 'var(--c-warning-text)' };
    return { bg: 'var(--c-danger-button)', text: 'var(--c-danger-text)' };
  };
  
  const colors = getColors(score);
  
  if (isOverall) {
    return (
      <div className="w-full p-4 rounded-xl border-2" style={{ backgroundColor: 'var(--c-primary-bg-light)', borderColor: 'var(--c-border)' }}>
        <div className="flex justify-between items-center mb-1">
          <span className="text-base font-bold" style={{ color: 'var(--c-text-header)' }}>{label}</span>
          <span className={`text-xl font-extrabold`} style={{ color: colors.text }}>{score} / {maxScore}</span>
        </div>
        <div className="w-full rounded-full h-3.5" style={{ backgroundColor: 'var(--c-border)' }}>
          <div 
            className={`h-3.5 rounded-full transition-all duration-700 ease-out`} 
            style={{ width: `${percentage}%`, backgroundColor: colors.bg }}
          ></div>
        </div>
      </div>
    );
  }


  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-1">
        <span className="text-base font-semibold" style={{ color: 'var(--c-text-body)' }}>{label}</span>
        <span className={`text-base font-bold`} style={{ color: colors.text }}>{score} / {maxScore}</span>
      </div>
      <div className="w-full rounded-full h-2.5" style={{ backgroundColor: 'var(--c-border)' }}>
        <div 
          className={`h-2.5 rounded-full transition-all duration-700 ease-out`} 
          style={{ width: `${percentage}%`, backgroundColor: colors.bg }}
        ></div>
      </div>
    </div>
  );
};

export default ScoreBar;