import type { FeedbackCategory, FeedbackStatus } from '../types/gallery';

export const FEEDBACK_CATEGORIES: ReadonlyArray<{
  value: FeedbackCategory;
  label: string;
  description: string;
}> = [
  {
    value: 'bug',
    label: 'Report a bug',
    description: 'Something is broken, stuck, or behaving unexpectedly.',
  },
  {
    value: 'feature',
    label: 'Suggest a feature',
    description: 'Share an idea that would improve your workflow.',
  },
  {
    value: 'feedback',
    label: 'Share feedback',
    description: 'Tell us what is working well or what feels confusing.',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'General questions, limit requests, or anything else.',
  },
];

export const FEEDBACK_STATUSES: ReadonlyArray<{
  value: FeedbackStatus;
  label: string;
}> = [
  { value: 'new', label: 'New' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const VALID_FEEDBACK_CATEGORIES = new Set<FeedbackCategory>(
  FEEDBACK_CATEGORIES.map((c) => c.value),
);

export const VALID_FEEDBACK_STATUSES = new Set<FeedbackStatus>(
  FEEDBACK_STATUSES.map((s) => s.value),
);

export const FEEDBACK_SUBJECT_MIN = 3;
export const FEEDBACK_SUBJECT_MAX = 120;
export const FEEDBACK_DESCRIPTION_MIN = 10;
export const FEEDBACK_DESCRIPTION_MAX = 2000;

export function getFeedbackCategoryLabel(category: FeedbackCategory): string {
  return FEEDBACK_CATEGORIES.find((item) => item.value === category)?.label || 'Other';
}

export function getFeedbackStatusLabel(status: FeedbackStatus): string {
  return FEEDBACK_STATUSES.find((item) => item.value === status)?.label || 'New';
}

export function isFeedbackCategory(value: unknown): value is FeedbackCategory {
  return typeof value === 'string' && VALID_FEEDBACK_CATEGORIES.has(value as FeedbackCategory);
}

export function isFeedbackStatus(value: unknown): value is FeedbackStatus {
  return typeof value === 'string' && VALID_FEEDBACK_STATUSES.has(value as FeedbackStatus);
}

/**
 * Strips protocol/origin, query parameters, hash fragments, control characters,
 * and excessive length from a client-supplied path so tokens or sensitive params
 * are never stored with feedback.
 */
export function sanitizeFeedbackPagePath(rawPath: unknown): string {
  if (typeof rawPath !== 'string') return '/dashboard';
  const trimmed = rawPath.trim();
  if (!trimmed) return '/dashboard';

  let pathname = trimmed;
  // If a full URL was somehow passed, extract only pathname
  if (/^https?:\/\//i.test(pathname)) {
    try {
      pathname = new URL(pathname).pathname;
    } catch {
      return '/dashboard';
    }
  }

  // Strip query string and hash fragment strictly
  pathname = pathname.split(/[?#]/)[0] || '/dashboard';
  // Remove control characters and whitespace
  pathname = pathname.replace(/[\u0000-\u001F\u007F\s]+/g, '');
  // Prevent traversal and collapse duplicate slashes
  pathname = pathname.replace(/\.\.+/g, '').replace(/\/{2,}/g, '/');

  if (!pathname.startsWith('/')) {
    pathname = `/${pathname}`;
  }
  if (pathname.length > 160) {
    pathname = pathname.slice(0, 160);
  }
  return pathname || '/dashboard';
}

export interface ValidatedFeedbackInput {
  category: FeedbackCategory;
  subject: string;
  description: string;
}

export function validateFeedbackInput(input: {
  category?: unknown;
  subject?: unknown;
  description?: unknown;
}): { ok: true; data: ValidatedFeedbackInput } | { ok: false; error: string } {
  if (!isFeedbackCategory(input.category)) {
    return { ok: false, error: 'Please choose a feedback category.' };
  }

  const subject = typeof input.subject === 'string' ? input.subject.trim().replace(/\s+/g, ' ') : '';
  if (subject.length < FEEDBACK_SUBJECT_MIN) {
    return {
      ok: false,
      error: `Please enter a short subject (at least ${FEEDBACK_SUBJECT_MIN} characters).`,
    };
  }
  if (subject.length > FEEDBACK_SUBJECT_MAX) {
    return {
      ok: false,
      error: `Subject must be ${FEEDBACK_SUBJECT_MAX} characters or fewer.`,
    };
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < FEEDBACK_DESCRIPTION_MIN) {
    return {
      ok: false,
      error: `Please share a few more details (at least ${FEEDBACK_DESCRIPTION_MIN} characters).`,
    };
  }
  if (description.length > FEEDBACK_DESCRIPTION_MAX) {
    return {
      ok: false,
      error: `Description must be ${FEEDBACK_DESCRIPTION_MAX} characters or fewer.`,
    };
  }

  return {
    ok: true,
    data: {
      category: input.category,
      subject,
      description,
    },
  };
}
