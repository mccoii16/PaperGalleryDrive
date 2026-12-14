import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface AuthAlertProps {
  tone?: 'error' | 'info' | 'success';
  children: React.ReactNode;
  className?: string;
}

const TONE_STYLES = {
  error: {
    container: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
    icon: AlertCircle,
    role: 'alert' as const,
  },
  info: {
    container: 'bg-[#F4EFFF] border-[#DFD2FF] text-[#4C1D95]',
    icon: Info,
    role: 'status' as const,
  },
  success: {
    container: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]',
    icon: CheckCircle2,
    role: 'status' as const,
  },
};

export function AuthAlert({ tone = 'error', children, className = '' }: AuthAlertProps) {
  const style = TONE_STYLES[tone];
  const Icon = style.icon;

  return (
    <div
      role={style.role}
      className={`px-4 py-3 rounded-[12px] border text-[14px] leading-relaxed flex items-start gap-2.5 ${style.container} ${className}`}
    >
      <Icon className="w-[18px] h-[18px] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function AuthDivider({ label = 'or use email' }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3.5" aria-hidden="true">
      <span className="h-px flex-1 bg-[#E7E5EF]" />
      <span className="text-[13px] font-medium text-[#747480] whitespace-nowrap">{label}</span>
      <span className="h-px flex-1 bg-[#E7E5EF]" />
    </div>
  );
}
