import React from 'react';
import { Award } from 'lucide-react';

interface DeveloperBadgeProps {
  compact?: boolean;
  className?: string;
}

export const DeveloperBadge: React.FC<DeveloperBadgeProps> = ({ compact = false, className = '' }) => {
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/35 px-2.5 py-1 text-amber-900 dark:text-amber-300 whitespace-nowrap shrink-0 ${className}`}
      title="برمجة إسماعيل زكريا شعبان"
    >
      <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
      <span className={`font-display font-semibold ${compact ? 'text-[11px]' : 'text-xs'}`}>
        برمجة إسماعيل زكريا شعبان
      </span>
    </div>
  );
};
