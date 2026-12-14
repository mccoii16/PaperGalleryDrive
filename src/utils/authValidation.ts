import { SERVER_PLAN_CATALOG } from '../../shared/planCatalog';
import { SHOW_PUBLIC_PRICING } from '../config/publicSiteFlags';

export const AUTH_PASSWORD_MIN_LENGTH = 8;

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getFreePlanGalleryAllowance(): number {
  const configured = SERVER_PLAN_CATALOG.free?.activeGalleryLimit;
  return typeof configured === 'number' && configured > 0 ? configured : 3;
}

export function formatFreePlanSubtitle(): string {
  const limit = getFreePlanGalleryAllowance();
  const noun = limit === 1 ? 'active gallery' : 'active galleries';
  return `Start free with ${limit} ${noun}. No credit card needed.`;
}

export function formatPublicSignupSubtitle(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): string {
  if (showPublicPricing) {
    return formatFreePlanSubtitle();
  }
  const limit = getFreePlanGalleryAllowance();
  const noun = limit === 1 ? 'active gallery' : 'active galleries';
  return `Free during early access with up to ${limit} ${noun}. No payment or credit card required.`;
}

export function validateName(value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned) {
    return 'Please enter your name.';
  }
  if (cleaned.length < 2) {
    return 'Please enter at least 2 characters.';
  }
  return null;
}

export function validateEmail(value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned || !SIMPLE_EMAIL_REGEX.test(cleaned)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validateNewPassword(value: string): string | null {
  if (!value) {
    return 'Please enter a password.';
  }
  if (value.length < AUTH_PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${AUTH_PASSWORD_MIN_LENGTH} characters.`;
  }
  return null;
}

export function validateLoginPassword(value: string): string | null {
  if (!value) {
    return 'Please enter your password.';
  }
  return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) {
    return 'Please re-enter your password.';
  }
  if (password !== confirmPassword) {
    return "Your passwords don't match.";
  }
  return null;
}

export interface RegistrationFieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function validateRegistrationForm(values: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): RegistrationFieldErrors {
  const errors: RegistrationFieldErrors = {};
  const nameErr = validateName(values.fullName);
  if (nameErr) errors.fullName = nameErr;

  const emailErr = validateEmail(values.email);
  if (emailErr) errors.email = emailErr;

  const passwordErr = validateNewPassword(values.password);
  if (passwordErr) errors.password = passwordErr;

  const confirmErr = validateConfirmPassword(values.password, values.confirmPassword);
  if (confirmErr) errors.confirmPassword = confirmErr;

  return errors;
}

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export function validateLoginForm(values: {
  email: string;
  password: string;
}): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const emailErr = validateEmail(values.email);
  if (emailErr) errors.email = emailErr;

  const passwordErr = validateLoginPassword(values.password);
  if (passwordErr) errors.password = passwordErr;

  return errors;
}

export interface ResetPasswordFieldErrors {
  password?: string;
  confirmPassword?: string;
}

export function validateResetPasswordForm(values: {
  password: string;
  confirmPassword: string;
}): ResetPasswordFieldErrors {
  const errors: ResetPasswordFieldErrors = {};
  const passwordErr = validateNewPassword(values.password);
  if (passwordErr) errors.password = passwordErr;

  const confirmErr = validateConfirmPassword(values.password, values.confirmPassword);
  if (confirmErr) errors.confirmPassword = confirmErr;

  return errors;
}

export function hasValidationErrors(errors: object): boolean {
  return Object.values(errors as Record<string, unknown>).some(Boolean);
}
