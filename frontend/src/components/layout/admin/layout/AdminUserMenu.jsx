'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { Icon } from '@/components/icons';

export function AdminUserMenu() {
  const tNav = useTranslations('navigation');
  const tAdmin = useTranslations('admin');

  const { user, logout } = useAuthStore();

  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setUserMenuOpen((current) => !current)}
        className="flex items-center gap-2 rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
        aria-expanded={userMenuOpen}
        aria-haspopup="true"
        aria-label={tNav('account')}
      >
        <div className="flex size-8 items-center justify-center rounded-full bg-primary/10">
          <span className="text-sm font-medium text-primary">
            {user?.name?.charAt(0)?.toUpperCase() || 'A'}
          </span>
        </div>

        <Icon
          name="chevronDown"
          size="sm"
          className="text-text-tertiary"
        />
      </button>

      {userMenuOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setUserMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {userMenuOpen && (
        <div className="absolute inset-e-0 z-50 mt-2 w-56 rounded-lg border border-border bg-surface py-2 shadow-xl animate-slide-in">
          <div className="border-b border-border px-4 py-3">
            <p className="truncate font-medium text-text-primary">
              {user?.name}
            </p>

            <p className="truncate text-sm text-text-tertiary">
              {user?.email}
            </p>

            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              {user?.role === 'master_admin' &&
                tAdmin('roleMasterAdmin')}

              {user?.role === 'staff' &&
                tAdmin('roleStaff')}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-4 py-2 text-start text-sm text-error hover:bg-surface-hover"
          >
            {tNav('logout')}
          </button>
        </div>
      )}
    </div>
  );
}
