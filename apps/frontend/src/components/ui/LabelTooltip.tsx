import React from 'react';
import Tooltip from './Tooltip';

interface LabelTooltipProps {
  label: React.ReactNode;
  tooltipContent: React.ReactNode;
  className?: string;
  iconClassName?: string;
}

export default function LabelTooltip({
  label,
  tooltipContent,
  className = '',
  iconClassName = 'text-gray-400',
}: LabelTooltipProps) {
  return (
    <Tooltip content={tooltipContent} position="right" theme="light">
      <span
        className={`inline-flex cursor-help items-center gap-1.5 border-b border-dashed border-gray-400 pb-[2px] font-bold transition-colors hover:border-gray-600 ${className}`}
      >
        {label}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          width={14}
          height={14}
          className={`shrink-0 ${iconClassName}`}
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      </span>
    </Tooltip>
  );
}
