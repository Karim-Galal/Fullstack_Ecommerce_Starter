'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox, Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/overlays/ConfirmDialog';
import { Dialog } from '@/components/ui/overlays/Dialog';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import { useToast } from '@/components/ui/feedback/ToastProvider';
import { ListSkeleton } from '@/components/ui/skeletons';
import { Icon } from '@/components/icons';
import { useQuery } from '@/hooks/useQuery';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraft,
} from '@/hooks/useFormDraft';
import { accountService } from '@/services/account';
import { getApiErrorMessage } from '@/lib/api-error';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/stores/authStore';
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChanges';

const emptyEmailForm = { email: '', current_password: '' };
const emptyPasswordForm = {
  current_password: '',
  password: '',
  password_confirmation: '',
};
const emptyDeleteForm = {
  confirmation: false,
  current_password: '',
  confirm_email: '',
};

function firstFieldError(errors, key) {
  const value = errors?.[key];

  return Array.isArray(value) ? value[0] : value;
}

function formatDate(value, locale) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function isLegacyUnusedWebToken(token) {
  const name = typeof token?.name === 'string' ? token.name.trim().toLowerCase() : '';

  return name === 'web' && !token?.last_used_at;
}

function SettingsCard({
  id,
  title,
  description,
  children,
  tone = 'default',
  headingLevel = 'h2',
}) {
  const Heading = headingLevel;

  return (
    <Card
      padding="lg"
      className={tone === 'danger' ? 'border-error/40' : undefined}
    >
      <header className="mb-5">
        <Heading id={id} className="text-lg font-semibold text-text-primary">
          {title}
        </Heading>
        {description && (
          <p className="mt-1 text-sm leading-6 text-text-secondary">
            {description}
          </p>
        )}
      </header>
      {children}
    </Card>
  );
}

export function AccountSettings({
  className = '',
  cardHeadingLevel = 'h2',
}) {
  const t = useTranslations('account.settings');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const { toast } = useToast();
  const formClassName = 'w-full space-y-4';
  const actionRowClassName = 'flex flex-wrap justify-start gap-3';

  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const setUser = useAuthStore((state) => state.setUser);
  const restoreSession = useAuthStore((state) => state.restoreSession);

  const isOAuth = Boolean(user?.is_oauth_account ?? user?.google_id);

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState({});

  const [emailForm, setEmailForm] = useState(emptyEmailForm);
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState(null);
  const [emailFieldErrors, setEmailFieldErrors] = useState({});

  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});

  const [tokenToRevoke, setTokenToRevoke] = useState(null);
  const [revokingToken, setRevokingToken] = useState(false);
  const [revokeOthersOpen, setRevokeOthersOpen] = useState(false);
  const [revokingOthers, setRevokingOthers] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteForm, setDeleteForm] = useState(emptyDeleteForm);
  const [deleteErrors, setDeleteErrors] = useState({});
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [draftsRestoredFor, setDraftsRestoredFor] = useState(null);

  const handledNotice = useRef(false);

  const {
    data: tokensResponse,
    status: tokensStatus,
    error: tokensError,
    isRefreshing: tokensRefreshing,
    refetch: refetchTokens,
    setData: setTokensData,
  } = useQuery({
    queryKey: queryKeys.tokens(userId),
    queryFn: () => accountService.listTokens(),
    enabled: Boolean(userId),
    staleTime: 0,
  });

  const tokens = Array.isArray(tokensResponse)
    ? tokensResponse
    : Array.isArray(tokensResponse?.data)
      ? tokensResponse.data
      : [];
  const visibleTokens = tokens.filter((token) => !isLegacyUnusedWebToken(token));

  // Restore non-sensitive profile/email drafts once per user before enabling
  // draft writes, so empty initial state never clears a stored draft.
  useEffect(() => {
    if (!userId || draftsRestoredFor === userId) return undefined;

    const timer = window.setTimeout(() => {
      const profileDraft = readFormDraft('account-profile', null, [], userId);
      const emailDraft = readFormDraft('account-email', null, [], userId);

      setProfileName(
        typeof profileDraft?.name === 'string'
          ? profileDraft.name
          : user?.name || '',
      );
      setEmailForm({
        ...emptyEmailForm,
        email: typeof emailDraft?.email === 'string' ? emailDraft.email : '',
      });
      setDraftsRestoredFor(userId);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [userId, user?.name, draftsRestoredFor]);

  const profileDraftBaseline = useMemo(
    () => ({ name: user?.name || '' }),
    [user?.name],
  );
  const profileDraftValue = useMemo(
    () => ({ name: profileName }),
    [profileName],
  );
  const emailDraftBaseline = useMemo(() => ({ email: '' }), []);
  const emailDraftValue = useMemo(
    () => ({ email: emailForm.email }),
    [emailForm.email],
  );
  const draftsReady = Boolean(userId) && draftsRestoredFor === userId;

  useFormDraft({
    resource: 'account-profile',
    recordId: null,
    userId,
    value: profileDraftValue,
    baseline: profileDraftBaseline,
    enabled: draftsReady,
  });

  useFormDraft({
    resource: 'account-email',
    recordId: null,
    userId,
    value: emailDraftValue,
    baseline: emailDraftBaseline,
    enabled: draftsReady,
  });

  // The signed verification link redirects back here. Show the outcome once,
  // refresh the persisted user, and remove the query flag from the URL.
  useEffect(() => {
    if (handledNotice.current || typeof window === 'undefined') return;

    const url = new URL(window.location.href);
    const status = url.searchParams.get('email_change');

    if (!status) return;

    handledNotice.current = true;

    if (status === 'success') {
      toast({ variant: 'success', description: t('emailChangeSuccess') });
      restoreSession({ force: true });
    } else {
      toast({ variant: 'destructive', description: t('emailChangeInvalid') });
    }

    url.searchParams.delete('email_change');
    window.history.replaceState(
      {},
      '',
      `${url.pathname}${url.search}${url.hash}`
    );
  }, [restoreSession, t, toast]);

  const profileDirty = profileName.trim() !== (user?.name || '');
  const emailDirty =
    emailForm.email.trim() !== '' || emailForm.current_password !== '';
  const passwordDirty = Object.values(passwordForm).some(
    (value) => value !== ''
  );
  const isDirty = profileDirty || emailDirty || passwordDirty;

  useUnsavedChangesWarning(isDirty, t('unsavedHint'));

  const updateEmailField = (key, value) => {
    setEmailForm((current) => ({ ...current, [key]: value }));
    setEmailFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  const updatePasswordField = (key, value) => {
    setPasswordForm((current) => ({ ...current, [key]: value }));
    setPasswordFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  const updateDeleteField = (key, value) => {
    setDeleteForm((current) => ({ ...current, [key]: value }));
    setDeleteErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();

    if (profileSaving) return;

    const name = profileName.trim();

    if (!name) {
      setProfileFieldErrors({ name: t('nameRequired') });
      return;
    }

    setProfileSaving(true);
    setProfileError(null);
    setProfileFieldErrors({});

    try {
      const response = await accountService.updateProfile({ name });

      if (response?.user) setUser(response.user);

      toast({
        variant: 'success',
        description: response?.message || t('profileSaved'),
      });
    } catch (error) {
      setProfileError(error);
      setProfileFieldErrors(error?.errors || {});

      if (!Object.keys(error?.errors || {}).length) {
        toast({
          variant: 'destructive',
          description: getApiErrorMessage(error, tCommon),
        });
      }
    } finally {
      setProfileSaving(false);
    }
  };

  const handleEmailSubmit = async (event) => {
    event.preventDefault();

    if (emailSaving) return;

    if (!emailForm.email.trim()) {
      setEmailFieldErrors({ email: t('emailRequired') });
      return;
    }

    setEmailSaving(true);
    setEmailError(null);
    setEmailFieldErrors({});

    try {
      const payload = { email: emailForm.email.trim() };

      if (!isOAuth || emailForm.current_password !== '') {
        payload.current_password = emailForm.current_password;
      }

      const response = await accountService.requestEmailChange(payload);

      if (response?.user) setUser(response.user);

      setEmailForm(emptyEmailForm);
      toast({
        variant: 'success',
        description: response?.message || t('emailRequested'),
      });
    } catch (error) {
      setEmailError(error);
      setEmailFieldErrors(error?.errors || {});

      if (!Object.keys(error?.errors || {}).length) {
        toast({
          variant: 'destructive',
          description: getApiErrorMessage(error, tCommon),
        });
      }
    } finally {
      setEmailSaving(false);
    }
  };

  const handleResendEmailChange = async () => {
    if (emailSaving) return;

    setEmailSaving(true);
    setEmailError(null);

    try {
      const response = await accountService.resendEmailChange();

      toast({
        variant: 'success',
        description: response?.message || t('verificationResent'),
      });
    } catch (error) {
      setEmailError(error);
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(error, tCommon),
      });
    } finally {
      setEmailSaving(false);
    }
  };

  const handleCancelEmailChange = async () => {
    if (emailSaving) return;

    setEmailSaving(true);
    setEmailError(null);

    try {
      const response = await accountService.cancelEmailChange();

      if (response?.user) setUser(response.user);

      toast({
        variant: 'success',
        description: response?.message || t('emailCancelled'),
      });
    } catch (error) {
      setEmailError(error);
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(error, tCommon),
      });
    } finally {
      setEmailSaving(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();

    if (passwordSaving) return;

    if (
      passwordForm.password !== passwordForm.password_confirmation
    ) {
      setPasswordFieldErrors({
        password_confirmation: t('passwordMismatch'),
      });
      return;
    }

    setPasswordSaving(true);
    setPasswordError(null);
    setPasswordFieldErrors({});

    try {
      const payload = {
        password: passwordForm.password,
        password_confirmation: passwordForm.password_confirmation,
      };

      if (!isOAuth || passwordForm.current_password !== '') {
        payload.current_password = passwordForm.current_password;
      }

      const response = await accountService.changePassword(payload);

      if (response?.user) setUser(response.user);

      setPasswordForm(emptyPasswordForm);
      await refetchTokens();
      toast({
        variant: 'success',
        description: response?.message || t('passwordSaved'),
      });
    } catch (error) {
      setPasswordError(error);
      setPasswordFieldErrors(error?.errors || {});

      if (!Object.keys(error?.errors || {}).length) {
        toast({
          variant: 'destructive',
          description: getApiErrorMessage(error, tCommon),
        });
      }
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRevokeToken = async () => {
    if (!tokenToRevoke || revokingToken) return;

    setRevokingToken(true);

    try {
      const response = await accountService.revokeToken(tokenToRevoke.id);
      const revokedId = tokenToRevoke.id;

      setTokensData((current) => {
        const currentTokens = Array.isArray(current)
          ? current
          : Array.isArray(current?.data)
            ? current.data
            : [];
        const nextTokens = currentTokens.filter(
          (token) => token.id !== revokedId,
        );

        return Array.isArray(current)
          ? nextTokens
          : { ...(current && typeof current === 'object' ? current : {}), data: nextTokens };
      });
      setTokenToRevoke(null);
      toast({
        variant: 'success',
        description: response?.message || t('apiTokenRevoked'),
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(error, tCommon),
      });
    } finally {
      setRevokingToken(false);
    }
  };

  const handleRevokeOthers = async () => {
    if (revokingOthers) return;

    setRevokingOthers(true);

    try {
      const response = await accountService.revokeOtherTokens();

      await refetchTokens();
      setRevokeOthersOpen(false);
      toast({
        variant: 'success',
        description: response?.message || t('revokedOthers'),
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(error, tCommon),
      });
    } finally {
      setRevokingOthers(false);
    }
  };

  const openDeleteDialog = () => {
    setDeleteForm(emptyDeleteForm);
    setDeleteErrors({});
    setDeleteError(null);
    setDeleteOpen(true);
  };

  const closeDeleteDialog = () => {
    if (deleting) return;

    setDeleteOpen(false);
  };

  const handleDeleteSubmit = async (event) => {
    event.preventDefault();

    if (deleting) return;

    const nextErrors = {};

    if (!deleteForm.confirmation) {
      nextErrors.confirmation = t('deleteConfirmationRequired');
    }

    if (isOAuth) {
      if (!deleteForm.confirm_email.trim()) {
        nextErrors.confirm_email = t('confirmEmailRequired');
      }
    } else if (!deleteForm.current_password) {
      nextErrors.current_password = t('currentPasswordRequired');
    }

    if (Object.keys(nextErrors).length) {
      setDeleteErrors(nextErrors);
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    setDeleteErrors({});

    try {
      const payload = { confirmation: true };

      if (isOAuth) {
        payload.confirm_email = deleteForm.confirm_email.trim();
      } else {
        payload.current_password = deleteForm.current_password;
      }

      const response = await accountService.deleteAccount(payload);

      clearFormDraft('account-profile', null, userId);
      clearFormDraft('account-email', null, userId);
      toast({
        variant: 'success',
        description: response?.message || t('accountDeleted'),
      });
      setDeleteOpen(false);
      setUser(null);
      router.push(`/${locale}`);
    } catch (error) {
      setDeleteError(error);
      setDeleteErrors(error?.errors || {});
    } finally {
      setDeleting(false);
    }
  };

  if (!user) return null;

  const pendingEmail = user.pending_email;

  return (
    <div className={`space-y-6 ${className}`}>
      {isDirty && (
        <p role="status" className="text-sm text-warning">
          {t('unsavedHint')}
        </p>
      )}

      <SettingsCard
        id="account-profile-title"
        title={t('profileTitle')}
        description={t('profileDescription')}
        headingLevel={cardHeadingLevel}
      >
        <form
          onSubmit={handleProfileSubmit}
          className={formClassName}
          aria-busy={profileSaving}
        >
          {profileError && (
            <Alert
              variant="destructive"
              description={getApiErrorMessage(profileError, tCommon)}
            />
          )}

          <Input
            id="account-name"
            label={t('nameLabel')}
            value={profileName}
            onChange={(event) => {
              setProfileName(event.target.value);
              setProfileFieldErrors((current) => ({
                ...current,
                name: undefined,
              }));
            }}
            error={firstFieldError(profileFieldErrors, 'name')}
            autoComplete="name"
            required
            disabled={profileSaving}
          />

          <div className={actionRowClassName}>
            <Button
              type="submit"
              loading={profileSaving}
              disabled={!profileDirty || profileSaving}
            >
              {t('saveChanges')}
            </Button>
          </div>
        </form>
      </SettingsCard>

      <SettingsCard
        id="account-email-title"
        title={t('emailTitle')}
        description={t('emailDescription')}
        headingLevel={cardHeadingLevel}
      >
        <div className="space-y-4">
          {emailError && (
            <Alert
              variant="destructive"
              description={getApiErrorMessage(emailError, tCommon)}
            />
          )}

          <div className="rounded-lg border border-border bg-surface-sunken px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-text-tertiary">
              {t('currentEmail')}
            </p>
            <p className="mt-1 break-all text-sm font-medium text-text-primary">
              {user.email}
            </p>
            <p className="mt-1 text-xs text-text-tertiary">
              {user.email_verified_at
                ? t('emailVerified')
                : t('emailUnverified')}
            </p>
          </div>

          {pendingEmail && (
            <Alert
              variant="warning"
              title={t('pendingEmailTitle')}
              description={t('pendingEmailNotice', { email: pendingEmail })}
            >
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResendEmailChange}
                  loading={emailSaving}
                >
                  {t('resendVerification')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCancelEmailChange}
                  disabled={emailSaving}
                >
                  {t('cancelEmailChange')}
                </Button>
              </div>
            </Alert>
          )}

          <form
            onSubmit={handleEmailSubmit}
            className={formClassName}
            aria-busy={emailSaving}
          >
            <Input
              id="account-new-email"
              type="email"
              label={t('newEmail')}
              value={emailForm.email}
              onChange={(event) => updateEmailField('email', event.target.value)}
              error={firstFieldError(emailFieldErrors, 'email')}
              autoComplete="email"
              required
              disabled={emailSaving}
            />

            {!isOAuth && (
              <Input
                id="account-email-current-password"
                type="password"
                label={t('currentPassword')}
                value={emailForm.current_password}
                onChange={(event) =>
                  updateEmailField('current_password', event.target.value)
                }
                error={firstFieldError(emailFieldErrors, 'current_password')}
                hint={t('currentPasswordHint')}
                autoComplete="current-password"
                disabled={emailSaving}
              />
            )}

            {isOAuth && (
              <p className="flex items-start gap-2 text-sm text-text-secondary">
                <Icon
                  name="info"
                  size="sm"
                  className="mt-0.5 shrink-0 text-text-tertiary"
                  aria-hidden="true"
                />
                {t('oauthEmailNote')}
              </p>
            )}

            <div className={actionRowClassName}>
              <Button
                type="submit"
                loading={emailSaving}
                disabled={emailSaving || !emailDirty}
              >
                {t('requestEmailChange')}
              </Button>
            </div>
          </form>
        </div>
      </SettingsCard>

      <SettingsCard
        id="account-password-title"
        title={t('passwordTitle')}
        description={t('passwordDescription')}
        headingLevel={cardHeadingLevel}
      >
        <form
          onSubmit={handlePasswordSubmit}
          className={formClassName}
          aria-busy={passwordSaving}
        >
          {passwordError && (
            <Alert
              variant="destructive"
              description={getApiErrorMessage(passwordError, tCommon)}
            />
          )}

          {isOAuth ? (
            <p className="flex items-start gap-2 text-sm text-text-secondary">
              <Icon
                name="info"
                size="sm"
                className="mt-0.5 shrink-0 text-text-tertiary"
                aria-hidden="true"
              />
              {t('oauthPasswordNote')}
            </p>
          ) : (
            <Input
              id="account-current-password"
              type="password"
              label={t('currentPassword')}
              value={passwordForm.current_password}
              onChange={(event) =>
                updatePasswordField('current_password', event.target.value)
              }
              error={firstFieldError(passwordFieldErrors, 'current_password')}
              autoComplete="current-password"
              disabled={passwordSaving}
            />
          )}

          <Input
            id="account-new-password"
            type="password"
            label={t('newPassword')}
            value={passwordForm.password}
            onChange={(event) =>
              updatePasswordField('password', event.target.value)
            }
            error={firstFieldError(passwordFieldErrors, 'password')}
            hint={t('passwordHint')}
            autoComplete="new-password"
            required
            disabled={passwordSaving}
          />

          <Input
            id="account-confirm-password"
            type="password"
            label={t('confirmPassword')}
            value={passwordForm.password_confirmation}
            onChange={(event) =>
              updatePasswordField(
                'password_confirmation',
                event.target.value
              )
            }
            error={firstFieldError(
              passwordFieldErrors,
              'password_confirmation'
            )}
            autoComplete="new-password"
            required
            disabled={passwordSaving}
          />

          <div className={actionRowClassName}>
            <Button
              type="submit"
              loading={passwordSaving}
              disabled={passwordSaving || !passwordDirty}
            >
              {t('updatePassword')}
            </Button>
          </div>
        </form>
      </SettingsCard>

      <SettingsCard
        id="account-security-title"
        title={t('securityTitle')}
        description={t('securityDescription')}
        headingLevel={cardHeadingLevel}
      >
          <div className="space-y-6">
            <section
              aria-labelledby="account-current-browser-title"
              className="rounded-lg border border-border bg-surface-sunken p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3
                  id="account-current-browser-title"
                  className="text-base font-semibold text-text-primary"
                >
                  {t('currentBrowserTitle')}
                </h3>
                <Badge variant="success" size="sm">
                  {t('currentBrowserBadge')}
                </Badge>
              </div>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                {t('currentBrowserDescription')}
              </p>
            </section>

            <section
              aria-labelledby="account-other-devices-title"
              className="space-y-3"
            >
              <div>
                <h3
                  id="account-other-devices-title"
                  className="text-base font-semibold text-text-primary"
                >
                  {t('otherDevicesTitle')}
                </h3>
                <p className="mt-1 text-sm leading-6 text-text-secondary">
                  {t('otherDevicesDescription')}
                </p>
              </div>

              {tokensStatus === 'ready' && (
                <div className={actionRowClassName}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevokeOthersOpen(true)}
                  >
                    {t('revokeOthers')}
                  </Button>
                </div>
              )}
            </section>

            <section
              aria-labelledby="account-api-tokens-title"
              className="space-y-3"
            >
              <div>
                <h3
                  id="account-api-tokens-title"
                  className="text-base font-semibold text-text-primary"
                >
                  {t('apiTokensTitle')}
                </h3>
                <p className="mt-1 text-sm leading-6 text-text-secondary">
                  {t('apiTokensDescription')}
                </p>
              </div>

              {tokensRefreshing && tokensStatus === 'ready' && (
                <div className={actionRowClassName}>
                  <RefreshingIndicator label={tCommon('refreshing')} />
                </div>
              )}

              {tokensStatus === 'loading' && (
                <div role="status" aria-label={t('apiTokensLoading')}>
                  <ListSkeleton items={3} lines={2} avatar={false} />
                  <span className="sr-only">{t('apiTokensLoading')}</span>
                </div>
              )}

              {tokensStatus === 'error' && (
                <Alert
                  variant="destructive"
                  title={t('apiTokensLoadError')}
                  description={getApiErrorMessage(tokensError, tCommon)}
                >
                  <Button variant="outline" size="sm" onClick={refetchTokens}>
                    {tCommon('retry')}
                  </Button>
                </Alert>
              )}

              {tokensStatus === 'ready' && visibleTokens.length === 0 && (
                <p className="text-sm text-text-secondary">
                  {t('noApiTokens')}
                </p>
              )}

              {tokensStatus === 'ready' && visibleTokens.length > 0 && (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {visibleTokens.map((token) => {
                    const created = formatDate(token.created_at, locale);
                    const lastUsed = formatDate(token.last_used_at, locale);

                    return (
                      <li key={token.id} className="flex flex-col gap-3 p-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="break-all text-sm font-medium text-text-primary">
                              {token.name}
                            </span>
                            {token.is_current && (
                              <Badge variant="primary" size="sm">
                                {t('currentDevice')}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-text-tertiary">
                            {created
                              ? t('tokenCreated', { date: created })
                              : null}
                          </p>
                          <p className="text-xs text-text-tertiary">
                            {lastUsed
                              ? t('tokenLastUsed', { date: lastUsed })
                              : t('tokenNeverUsed')}
                          </p>
                        </div>

                        {!token.is_current && (
                          <div className={actionRowClassName}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setTokenToRevoke(token)}
                            >
                              {t('revoke')}
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="account-delete-title"
              className="rounded-lg border border-error/40 p-4 sm:p-5"
            >
              <h3
                id="account-delete-title"
                className="text-base font-semibold text-text-primary"
              >
                {t('dangerTitle')}
              </h3>
              <p className="mt-1 text-sm leading-6 text-text-secondary">
                {t('dangerDescription')}
              </p>
              <p className="mt-3 text-sm leading-6 text-text-secondary">
                {t('dangerNote')}
              </p>
              <div className={`mt-4 ${actionRowClassName}`}>
                <Button variant="destructive" onClick={openDeleteDialog}>
                  {t('deleteAccount')}
                </Button>
              </div>
            </section>
          </div>
      </SettingsCard>

      <ConfirmDialog
        isOpen={Boolean(tokenToRevoke)}
        onClose={() => {
          if (!revokingToken) setTokenToRevoke(null);
        }}
        onConfirm={handleRevokeToken}
        title={t('revokeApiTokenTitle')}
        description={t('revokeApiTokenText')}
        confirmText={t('revoke')}
        cancelText={tCommon('cancel')}
        variant="destructive"
        isLoading={revokingToken}
        icon="lock"
        footerClassName="flex-wrap justify-start"
      />

      <ConfirmDialog
        isOpen={revokeOthersOpen}
        onClose={() => {
          if (!revokingOthers) setRevokeOthersOpen(false);
        }}
        onConfirm={handleRevokeOthers}
        title={t('revokeOthersTitle')}
        description={t('revokeOthersText')}
        confirmText={t('revokeOthersConfirm')}
        cancelText={tCommon('cancel')}
        variant="destructive"
        isLoading={revokingOthers}
        icon="lock"
        footerClassName="flex-wrap justify-start"
      />

      <Dialog
        isOpen={deleteOpen}
        onClose={closeDeleteDialog}
        title={t('deleteTitle')}
        size="md"
        closeOnOverlay={!deleting}
        closeOnEscape={!deleting}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-start">
            <Button
              variant="ghost"
              onClick={closeDeleteDialog}
              disabled={deleting}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="submit"
              form="account-delete-form"
              variant="destructive"
              loading={deleting}
            >
              {deleting ? t('deleting') : t('deleteSubmit')}
            </Button>
          </div>
        }
      >
        <form
          id="account-delete-form"
          onSubmit={handleDeleteSubmit}
          className="space-y-4"
          aria-busy={deleting}
        >
          <Alert variant="destructive" description={t('deleteText')} />

          {deleteError && (
            <Alert
              variant="destructive"
              description={getApiErrorMessage(deleteError, tCommon)}
            />
          )}

          {isOAuth ? (
            <Input
              id="account-delete-confirm-email"
              type="email"
              label={t('confirmEmail')}
              value={deleteForm.confirm_email}
              onChange={(event) =>
                updateDeleteField('confirm_email', event.target.value)
              }
              error={firstFieldError(deleteErrors, 'confirm_email')}
              hint={t('confirmEmailHint', { email: user.email })}
              autoComplete="email"
              disabled={deleting}
            />
          ) : (
            <Input
              id="account-delete-password"
              type="password"
              label={t('currentPassword')}
              value={deleteForm.current_password}
              onChange={(event) =>
                updateDeleteField('current_password', event.target.value)
              }
              error={firstFieldError(deleteErrors, 'current_password')}
              autoComplete="current-password"
              disabled={deleting}
            />
          )}

          <Checkbox
            id="account-delete-confirmation"
            label={t('deleteConfirmation')}
            checked={deleteForm.confirmation}
            onChange={(event) =>
              updateDeleteField('confirmation', event.target.checked)
            }
            error={firstFieldError(deleteErrors, 'confirmation')}
            disabled={deleting}
          />

          {firstFieldError(deleteErrors, 'account') && (
            <Alert
              variant="destructive"
              description={firstFieldError(deleteErrors, 'account')}
            />
          )}
        </form>
      </Dialog>
    </div>
  );
}

export default AccountSettings;
