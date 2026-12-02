'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { authService } from '@/services/auth';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export default function ResetPasswordForm({ token, email }) {
  const locale = useLocale();
  const t = useTranslations('auth');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const validLink = Boolean(token && email);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (password !== confirmation) {
      setError(t('passwordsDoNotMatch'));
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({
        token,
        email,
        password,
        password_confirmation: confirmation,
      });
      setSuccess(true);
    } catch (err) {
      setError(err.message || t('resetPasswordFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-sunken px-4 py-12">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-text-primary">{t('resetPasswordTitle')}</h1>
          <p className="mt-2 text-text-secondary">{t('resetPasswordSubtitle')}</p>
        </header>

        <section className="card space-y-6 p-6">
          {!validLink && <Alert variant="destructive" description={t('invalidResetLink')} />}
          {error && <Alert variant="destructive" description={error} />}
          {success && <Alert variant="success" description={t('resetPasswordSuccess')} />}

          {validLink && !success && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                id="reset-password"
                label={t('newPassword')}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t('newPasswordPlaceholder')}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <Input
                id="reset-password-confirmation"
                label={t('confirmPassword')}
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={t('passwordConfirmationPlaceholder')}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                {loading ? t('resettingPassword') : t('resetPassword')}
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