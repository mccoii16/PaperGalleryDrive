import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: 'current-password' | 'new-password';
  required?: boolean;
  minLength?: number;
  disabled?: boolean;
  error?: string | null;
  labelAction?: React.ReactNode;
}

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete = 'current-password',
  required,
  minLength,
  disabled,
  error,
  labelAction,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const hasError = Boolean(error);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={id} className="block text-[14px] font-medium text-[#111114]">
          {label}
        </label>
        {labelAction}
      </div>

      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          disabled={disabled}
          aria-invalid={hasError ? 'true' : undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={`w-full h-[52px] pl-4 pr-12 text-[16px] leading-normal bg-white text-[#111114] placeholder:text-[#8E8E9A] rounded-[12px] border transition-[border-color,box-shadow] duration-200 focus:outline-none disabled:opacity-60 disabled:bg-[#FAFAFC] ${
            hasError
              ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[3px] focus:ring-[#DC2626]/15'
              : 'border-[#E5E5EC] hover:border-[#CFCFD9] focus:border-[#7020F8] focus:ring-[3px] focus:ring-[#7020F8]/15'
          }`}
        />

        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-[9px] inline-flex items-center justify-center text-[#747480] hover:text-[#111114] hover:bg-[#F4EFFF]/60 transition-colors duration-200 cursor-pointer disabled:opacity-50"
        >
          <span
            key={visible ? 'hide' : 'show'}
            className="inline-flex items-center justify-center transition-transform duration-200"
          >
            {visible ? (
              <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Eye className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
            )}
          </span>
        </button>
      </div>

      {hasError && (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] leading-snug text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
