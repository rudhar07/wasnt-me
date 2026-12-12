'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/report';

/** Reports uncaught errors and unhandled promise rejections. Renders nothing. */
export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) =>
      // No Error object (a bare message): say where it came from instead of a stack.
      reportError('error', e.error ?? e.message, undefined, e.filename ? `    at ${e.filename}:${e.lineno}:${e.colno}` : undefined);
    const onRejection = (e: PromiseRejectionEvent) => reportError('unhandledrejection', e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
