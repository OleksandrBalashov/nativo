'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'danger';
  size?: 'sm' | 'default' | 'md' | 'lg';
  isLoading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', isLoading, children, disabled, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center rounded-2xl font-medium transition-all duration-300 ease-out focus:outline-none focus:ring-2 focus:ring-[#6c8aff]/20 focus:ring-offset-0 disabled:opacity-40 disabled:pointer-events-none';

    const variants: Record<string, string> = {
      default:
        'bg-gradient-to-b from-[#7b94ff] to-[#6c8aff] text-white border border-white/20 shadow-[0_4px_20px_rgba(108,138,255,0.32),inset_0_1px_0_rgba(255,255,255,0.28)] hover:from-[#6c8aff] hover:to-[#5b7eff] hover:shadow-[0_8px_32px_rgba(108,138,255,0.4),inset_0_1px_0_rgba(255,255,255,0.32)] hover:-translate-y-[1px] active:translate-y-0',
      primary:
        'bg-gradient-to-b from-[#7b94ff] to-[#6c8aff] text-white border border-white/20 shadow-[0_4px_20px_rgba(108,138,255,0.32),inset_0_1px_0_rgba(255,255,255,0.28)] hover:from-[#6c8aff] hover:to-[#5b7eff] hover:shadow-[0_8px_32px_rgba(108,138,255,0.4),inset_0_1px_0_rgba(255,255,255,0.32)] hover:-translate-y-[1px] active:translate-y-0',
      secondary:
        'bg-white/70 backdrop-blur-md border border-white/65 text-gray-500 shadow-[0_2px_8px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] hover:bg-white/88 hover:border-white/80 hover:text-gray-900 hover:shadow-[0_4px_16px_rgba(108,138,255,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]',
      outline:
        'bg-white/60 backdrop-blur-md border border-white/60 text-gray-500 hover:bg-white/80 hover:border-white/75 hover:text-gray-900',
      ghost:
        'bg-transparent text-gray-500 hover:bg-white/60 hover:text-gray-900',
      destructive:
        'bg-red-500/8 text-red-400 border border-red-500/15 hover:bg-red-500/12 hover:border-red-500/25',
      danger:
        'bg-red-500/8 text-red-400 border border-red-500/15 hover:bg-red-500/12 hover:border-red-500/25',
    };

    const sizes: Record<string, string> = {
      sm: 'px-3.5 py-1.5 text-xs gap-1.5',
      default: 'px-5 py-2.5 text-sm gap-2',
      md: 'px-5 py-2.5 text-sm gap-2',
      lg: 'px-7 py-3.5 text-sm gap-2.5',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 size={16} className="animate-spin -ml-1 mr-2" />
            Loading...
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button };
