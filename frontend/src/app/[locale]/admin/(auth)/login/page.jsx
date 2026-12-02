'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import Link from 'next/link';
import { useAuthStore, isAdminUser } from '@/stores/authStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { getApiErrorMessage } from '@/lib/api-error';
import { authService } from '@/services/auth';
import { storeConfig } from '@/config/store';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const isArabic = locale === 'ar';

  const tAuth = useTranslations('auth');
  const tCommon = useTranslations('common');
  const [showPassword, setShowPassword] = useState(false);

  const { setUser, setLoading, logout } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState(null);

  

  const adminRoot = `/${locale}/admin`;
  const requestedCallback = searchParams.get('callbackUrl');
  const isAdminCallback =
    typeof requestedCallback === 'string' &&
    (requestedCallback === adminRoot ||
      requestedCallback.startsWith(`${adminRoot}/`)) &&
    !requestedCallback.startsWith(`${adminRoot}/login`);

  const callbackUrl = isAdminCallback ? requestedCallback : adminRoot;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLoading) return;

    setErrorState(null);
    setIsLoading(true);
    setLoading(true);

    try {
      const response = await authService.login({
        email: email.trim(),
        password,
        device_name: 'web',
        remember: rememberMe,
      });

      if (!isAdminUser(response.user)) {
        // The credentials are valid, but this page only admits administrators.
        await logout();
        setErrorState(tAuth('adminAccessRequired'));
        return;
      }

      setUser(response.user);
      router.replace(callbackUrl);
    } catch (err) {
      setErrorState(
        err?.status === 401 || err?.status === 422
          ? tAuth('invalidCredentials')
          : getApiErrorMessage(err, tCommon)
      );
    } finally {
      setIsLoading(false);
      setLoading(false);
    }
  };

  return (
    <main
      dir={isArabic ? 'rtl' : 'ltr'}
      className="min-h-screen flex items-center justify-center bg-surface-sunken px-4 py-12"
    >
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <Link
            href={`/${locale}`}
            className="mb-3 inline-block"
            aria-label="Home"
          >
            <span className="text-2xl font-bold text-text-primary">
              {storeConfig.name}
            </span>
          </Link>

          <h1 className="text-3xl font-bold text-text-primary">
            {tAuth('login')}
          </h1>

          <p className="mt-2 text-text-secondary">
            {isArabic
              ? 'مرحبًا بعودتك، سجّل الدخول إلى حسابك'
              : 'Welcome back. Sign in to your account.'}
          </p>
        </header>

        <section className="card space-y-6 p-6">
          {error && (
            <Alert
              variant="destructive"
              description={error}
              dismissible
              onDismiss={() => setErrorState(null)}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              id="login-email"
              label={tAuth('email')}
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                isArabic
                  ? 'أدخل بريدك الإلكتروني'
                  : 'Enter your email address'
              }
              required
              autoComplete="email"
              autoFocus
              disabled={isLoading}
            />


            <div className="relative">
              <Input
                id="login-password"
                label={tAuth('password')}
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isArabic
                    ? 'أدخل كلمة المرور'
                    : 'Enter your password'
                }
                required
                autoComplete="current-password"
                className="pe-10"
                disabled={isLoading}
              />

              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword
                    ? tAuth('hidePassword')
                    : tAuth('showPassword')
                }
                aria-pressed={showPassword}
                disabled={isLoading}
                className="absolute inset-e-3 top-9.5 text-text-tertiary transition-colors hover:text-text-primary"
              >
                <Icon
                  name={showPassword ? 'viewOff' : 'view'}
                  size="sm"
                />
              </button>
            </div>

            

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  name="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={isLoading}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
                />

                <span className="text-sm text-text-secondary">
                  {tAuth('rememberMe')}
                </span>
              </label>
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={isLoading}
            >
              {isLoading
                ? isArabic
                  ? 'جارٍ تسجيل الدخول...'
                  : 'Signing in...'
                : tAuth('login')}
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}