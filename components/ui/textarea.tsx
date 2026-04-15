'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-medium text-gray-900/80 mb-2">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          className={cn(
            'block w-full rounded-2xl border px-4 py-3',
            'bg-white/72 backdrop-blur-md border-white/65',
            'shadow-[inset_0_1px_3px_rgba(0,0,0,0.04),0_1px_0_rgba(255,255,255,0.8)]',
            'text-sm text-gray-900 placeholder:text-gray-500',
            'focus:bg-white/88 focus:border-[#6c8aff]/45 focus:ring-2 focus:ring-[#6c8aff]/12 focus:outline-none',
            'focus:shadow-[0_0_0_3px_rgba(108,138,255,0.12),inset_0_1px_3px_rgba(0,0,0,0.03)]',
            'disabled:opacity-60 disabled:cursor-not-allowed',
            'transition-all duration-300 min-h-[120px] resize-y',
            error && 'border-red-500/50 focus:border-red-500 focus:ring-red-500/10',
            className
          )}
          {...props}
        />
        {helperText && !error && (
          <p className="mt-1.5 text-sm text-gray-500">{helperText}</p>
        )}
        {error && (
          <p className="mt-1.5 text-sm text-red-400">{error}</p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

export { Textarea };
