import React from 'react';
import { AuthLayout } from './auth';

interface AuthSplitShellProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Compatibility wrapper forwarding legacy AuthSplitShell imports to the redesigned AuthLayout.
 */
export function AuthSplitShell({ title, subtitle, children, footer }: AuthSplitShellProps) {
  return (
    <AuthLayout title={title} description={subtitle}>
      {children}
      {footer && <div className="mt-6 pt-5 border-t border-[#E7E5EF]">{footer}</div>}
    </AuthLayout>
  );
}
