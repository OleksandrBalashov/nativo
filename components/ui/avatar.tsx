import Image from 'next/image';
import { cn, getInitials } from '@/lib/utils';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizes = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const imageSizes = {
  sm: 32,
  md: 40,
  lg: 56,
  xl: 80,
};

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const initials = getInitials(name || 'U');

  if (src) {
    return (
      <div className={cn('relative rounded-2xl overflow-hidden border border-gray-200 shadow-card', sizes[size], className)}>
        <Image
          src={src}
          alt={name}
          width={imageSizes[size]}
          height={imageSizes[size]}
          className="object-cover w-full h-full"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-2xl bg-[#f3f4f6] border border-gray-200 text-gray-500 font-semibold shadow-card',
        sizes[size],
        className
      )}
    >
      {initials}
    </div>
  );
}
