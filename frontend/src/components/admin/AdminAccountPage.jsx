'use client';

import { useTranslations } from 'next-intl';
import { AdminPageHeader } from '@/components/admin/shared/AdminPageHeader';
import { AccountSettings } from '@/components/account/AccountSettings';

export function AdminAccountPage() {
  const t = useTranslations('admin');

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        title={t('adminAccountTitle')}
        description={t('adminAccountDescription')}
      />

      <AccountSettings />
    </div>
  );
}

export default AdminAccountPage;
