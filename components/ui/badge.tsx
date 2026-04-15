import { cn } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'destructive' | 'danger' | 'info';
  size?: 'sm' | 'md';
  className?: string;
}

const variants: Record<string, string> = {
  default: 'bg-[#6c8aff]/8 text-[#5b7eff] border border-[#6c8aff]/12',
  success: 'bg-[#22c55e]/8 text-[#4ade80] border border-[#22c55e]/12',
  warning: 'bg-[#f59e0b]/8 text-[#fbbf24] border border-[#f59e0b]/12',
  destructive: 'bg-red-500/8 text-red-400 border border-red-500/12',
  danger: 'bg-red-500/8 text-red-400 border border-red-500/12',
  info: 'bg-[#6c8aff]/8 text-[#5b7eff] border border-[#6c8aff]/12',
};

const sizes = {
  sm: 'text-xs px-2.5 py-0.5',
  md: 'text-sm px-3 py-1',
};

export function Badge({ children, variant = 'default', size = 'sm', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full tracking-wide',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </span>
  );
}
