'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/overlays/ConfirmDialog';

/**
 * Shared confirmation shown when an Admin explicitly cancels a create/edit
 * form that still has an unsaved draft. Closing the dialog via X, outside
 * click, or Escape does not use this prompt; it preserves the draft instead.
 */
export function FormDraftDiscardDialog({ isOpen, onClose, onConfirm }) {
  const t = useTranslations('admin');

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title={t('draftDiscardTitle')}
      description={t('draftDiscardText')}
      confirmText={t('draftDiscardConfirm')}
      cancelText={t('draftDiscardKeep')}
      variant="destructive"
    />
  );
}
