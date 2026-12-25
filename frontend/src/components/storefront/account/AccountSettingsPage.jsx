'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Breadcrumbs } from '@/components/ui/navigation/Breadcrumbs';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
import { PageSkeleton } from '@/components/ui/skeletons/PageSkeleton';
import { AccountSettings } from '@/components/account/AccountSettings';
import { useAuthStore } from '@/stores/authStore';
import { useIsMounted } from '@/lib/use-mounted';

export function AccountSettingsPage() {
  const locale = useLocale();
  const t = useTranslations('account');
  const tNav = useTranslations('navigation');

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const mounted = useIsMounted();

  const breadcrumbItems = [
    { href: `/${locale}`, label: tNav('home') },
    { href: `/${locale}/account`, label: tNav('account') },
    { label: t('settings.title') },
  ];

  if (!mounted) {
    return (
      <div className="shell py-14">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="shell py-10 sm:py-14">
        <Breadcrumbs items={breadcrumbItems} className="mb-8 text-sm" />
        <EmptyState
          icon="user"
          title={t('signInTitle')}
          description={t('signInText')}
          action={
            <Link
              href={`/${locale}/login?callbackUrl=${encodeURIComponent(
                `/${locale}/account/settings`,
              )}`}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-on transition-colors hover:bg-primary-hover"
            >
              {t('signIn')}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="shell py-10 sm:py-14">
      <Breadcrumbs items={breadcrumbItems} className="mb-8 text-sm" />

      <SectionHeading
        as="h1"
        eyebrow={t('eyebrow')}
        title={t('settings.title')}
        description={t('settings.description')}
        className="max-w-2xl"
        titleClassName="text-4xl font-normal tracking-[-0.035em] text-text-primary sm:text-5xl"
        descriptionClassName="mt-4 text-sm leading-7 text-text-secondary sm:text-base"
      />

      <div className="mt-10">
        <AccountSettings cardHeadingLevel="h2" />
      </div>
    </div>
  );
}

export default AccountSettingsPage;
