'use client';

import { cn } from '@/lib/utils';

interface RatingProps {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
  onChange?: (value: number) => void;
  readonly?: boolean;
}

const sizes = {
  sm: 'text-sm',
  md: 'text-lg',
  lg: 'text-2xl',
};

export function Rating({
  value,
  max = 5,
  size = 'md',
  showValue = true,
  onChange,
  readonly = true,
}: RatingProps) {
  const stars = Array.from({ length: max }, (_, i) => i + 1);

  return (
    <div className="inline-flex items-center gap-1" aria-label={`Rating: ${value} out of ${max}`}>
      <span className="sr-only">{`Rating: ${value} out of ${max}`}</span>
      <div className={cn('inline-flex gap-0.5', sizes[size])}>
        {stars.map((star) =>
          readonly ? (
            <span
              key={star}
              aria-hidden="true"
              className={cn(
                'leading-none select-none',
                star <= value ? 'text-amber-400' : 'text-gray-300'
              )}
            >
              ★
            </span>
          ) : (
            <button
              key={star}
              type="button"
              onClick={() => onChange?.(star)}
              aria-label={`Rate ${star} star${star !== 1 ? 's' : ''}`}
              aria-pressed={star <= value}
              className={cn(
                'transition-all duration-200 p-0 leading-none cursor-pointer hover:scale-125',
                star <= value ? 'text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.3)]' : 'text-gray-300'
              )}
            >
              ★
            </button>
          )
        )}
      </div>
      {showValue && (
        <span className={cn('text-gray-500 ml-1 font-medium', size === 'sm' ? 'text-xs' : 'text-sm')}>
          {value.toFixed(1)}
        </span>
      )}
    </div>
  );
}
