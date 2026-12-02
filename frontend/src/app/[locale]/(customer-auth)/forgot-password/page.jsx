'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { storeConfig } from '@/config/store';
import { authService } from '@/services/auth';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export default function ForgotPasswordPage() {
  const locale = useLocale();
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await authService.forgotPassword(email.trim());
      setSuccess(true);
    } catch (err) {
      setError(err.message || t('forgotPasswordFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-sunken px-4 py-12">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <Link href={`/${locale}`} className="mb-6 inline-block text-2xl font-bold text-text-primary">
            {storeConfig.name}
          </Link>
          <h1 className="text-3xl font-bold text-text-primary">{t('forgotPasswordTitle')}</h1>
          <p className="mt-2 text-text-secondary">{t('forgotPasswordSubtitle')}</p>
        </header>

        <section className="card space-y-6 p-6">
          {error && <Alert variant="destructive" description={error} />}
          {success && <Alert variant="success" description={t('resetLinkSent')} />}

          {!success && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                id="forgot-password-email"
                label={t('email')}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('emailPlaceholder')}
                autoComplete="email"
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                {loading ? t('sendingResetLink') : t('sendResetLink')}
              </Button>
            </form>
          )}

          <p className="text-center text-sm">
            <Link href={`/${locale}/login`} className="font-medium text-primary hover:underline">
              {t('backToLogin')}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}