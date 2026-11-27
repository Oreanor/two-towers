import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Full-height screen column with safe-area padding; shared with GameScreen. */
export const SCREEN_BASE =
  'flex min-h-dvh w-full flex-col px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))]';

type Props = {
  children: ReactNode;
  centered?: boolean;
  className?: string;
};

export default function ScreenLayout({ children, centered = false, className }: Props) {
  return (
    <div
      className={cn(
        SCREEN_BASE,
        'max-w-[520px] gap-4',
        centered && 'items-center justify-center text-center',
        className,
      )}
    >
      {children}
    </div>
  );
}
