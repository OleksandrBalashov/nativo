'use client';

import { useRef, useEffect, ReactNode } from 'react';

interface RevealSectionProps {
  children: ReactNode;
  className?: string;
  animation?: 'fade-up' | 'blur' | 'scale' | 'left' | 'right';
  delay?: number;
  stagger?: boolean;
}

export function RevealSection({ children, className = '', animation = 'fade-up', delay = 0, stagger = false }: RevealSectionProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (delay > 0) {
              setTimeout(() => entry.target.classList.add('revealed'), delay);
            } else {
              entry.target.classList.add('revealed');
            }
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );

    if (stagger) {
      // Observe each child
      const children = el.querySelectorAll(':scope > *');
      children.forEach((child) => observer.observe(child));
    } else {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [delay, stagger]);

  const animClass = {
    'fade-up': 'reveal-fade-up',
    'blur': 'reveal-blur',
    'scale': 'reveal-scale',
    'left': 'reveal-left',
    'right': 'reveal-right',
  }[animation];

  return (
    <div ref={ref} className={`${stagger ? 'stagger-children' : animClass} ${className}`}>
      {children}
    </div>
  );
}
