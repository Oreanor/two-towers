'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { useI18n } from '@/lib/i18n';
import { BOARD_SIZE } from '@/lib/game/constants';
import { assetUrl } from '@/lib/assets';
import Button from '@/components/ui/Button';
import ScreenLayout from '@/components/ui/ScreenLayout';
import LoadingScreen from '@/components/ui/LoadingScreen';

export default function LoginScreen() {
  const { user, loading, login } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace('/');
  }, [loading, user, router]);

  if (loading || user) {
    return <LoadingScreen />;
  }

  return (
    <ScreenLayout centered>
      <div className="relative w-[min(460px,92vw)]" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="block h-auto w-full rounded-xl shadow-[0_8px_28px_rgba(0,0,0,0.35)]"
          src={assetUrl('pic.webp')}
          width={960}
          height={960}
          fetchPriority="high"
          alt=""
          draggable={false}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="pointer-events-none absolute left-1/2 top-[75%] h-auto w-[72%] -translate-x-1/2 -translate-y-1/2 select-none invert opacity-[0.82]"
          src={assetUrl('logo.webp')}
          width={760}
          height={170}
          alt=""
          draggable={false}
        />
      </div>

      <div className="flex w-full max-w-[320px] flex-col gap-2.5 self-center">
        <Button variant="primary" onClick={login}>
          {t('login.guest')}
        </Button>
      </div>

      <div className="flex max-w-[min(82vw,360px)] flex-col items-center gap-1.5">
        <p className="m-0 text-xs text-muted">
          {t('login.subtitle', { size: BOARD_SIZE })}
        </p>
        <a
          className="text-xs leading-snug text-muted underline underline-offset-2 hover:text-fg"
          href="mailto:oreanor@gmail.com"
        >
          © 2026 Oreanor Aurgilion
        </a>
      </div>
    </ScreenLayout>
  );
}
