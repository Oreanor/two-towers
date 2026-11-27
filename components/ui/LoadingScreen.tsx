'use client';

import { useI18n } from '@/lib/i18n';
import ScreenLayout from './ScreenLayout';

/** Full-screen placeholder while auth / local data are being resolved. */
export default function LoadingScreen() {
  const { t } = useI18n();
  return (
    <ScreenLayout centered>
      <p className="text-muted">{t('common.loading')}</p>
    </ScreenLayout>
  );
}
