import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Props = {
  children: ReactNode;
  className?: string;
};

export default function Card({ children, className }: Props) {
  return (
    <div className={cn('flex flex-col gap-2.5 rounded-2xl bg-card p-4', className)}>
      {children}
    </div>
  );
}
