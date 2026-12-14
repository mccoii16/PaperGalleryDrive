import React from 'react';

export interface AuthFormFieldProps {
  id: string;
  label: string;
  type?: 'text' | 'email';
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string | null;
  labelAction?: React.ReactNode;
}

export function AuthFormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  required,
  disabled,
  error,
  labelAction,
}: AuthFormFieldProps) {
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

      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        aria-invalid={hasError ? 'true' : undefined}
        aria-describedby={hasError ? errorId : undefined}
        className={`w-full h-[52px] px-4 text-[16px] leading-normal bg-white text-[#111114] placeholder:text-[#8E8E9A] rounded-[12px] border transition-[border-color,box-shadow] duration-200 focus:outline-none disabled:opacity-60 disabled:bg-[#FAFAFC] ${
          hasError
            ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[3px] focus:ring-[#DC2626]/15'
            : 'border-[#E5E5EC] hover:border-[#CFCFD9] focus:border-[#7020F8] focus:ring-[3px] focus:ring-[#7020F8]/15'
        }`}
      />

      {hasError && (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] leading-snug text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
