'use client';

import { useEffect } from 'react';

/**
 * Warn before the browser unloads the page while a form has unsaved changes.
 * The browser owns the prompt text; the message is a fallback for engines that
 * still read `returnValue`.
 */
export function useUnsavedChangesWarning(isDirty, message) {
  useEffect(() => {
    if (!isDirty) return undefined;

    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = message || '';
      return event.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, message]);
}
