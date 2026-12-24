import React, { useState } from 'react';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'blue' | 'gold' | 'emerald' | 'slate';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const TONE_MAP = {
  blue: 'bg-blue-700 text-white dark:bg-blue-600',
  gold: 'bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950',
  emerald: 'bg-emerald-700 text-white dark:bg-emerald-600',
  slate: 'bg-slate-700 text-white dark:bg-slate-600',
};

function getInitialsParts(name: string): string[] {
  const parts = name
    .replace(/^أ\.\s*/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return ['د'];
  if (parts.length === 1) return [parts[0].slice(0, 1)];
  return [parts[0].slice(0, 1), parts[1].slice(0, 1)];
}

export const Avatar: React.FC<AvatarProps> = ({ name, src, size = 'md', tone = 'blue', className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <div
        className={`relative rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 ${SIZE_MAP[size]} ${className}`}
      >
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  const letters = getInitialsParts(name);

  return (
    <div
      aria-label={name}
      className={`inline-flex items-center justify-center gap-0.5 rounded-full shrink-0 font-display font-bold select-none ${SIZE_MAP[size]} ${TONE_MAP[tone]} ${className}`}
    >
      {letters.map((ch, idx) => (
        <span key={idx} className="leading-none">
          {ch}
        </span>
      ))}
    </div>
  );
};
