import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import type { FeedbackCategory } from '../types/gallery';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_DESCRIPTION_MAX,
  FEEDBACK_SUBJECT_MAX,
  sanitizeFeedbackPagePath,
  validateFeedbackInput,
} from '../utils/feedbackUtils';

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  defaultCategory?: FeedbackCategory;
}

export function FeedbackModal({
  open,
  onClose,
  defaultCategory = 'feedback',
}: FeedbackModalProps) {
  const location = useLocation();
  const { submitFeedback } = useApp();

  const [category, setCategory] = useState<FeedbackCategory>(defaultCategory);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  useAccessibleDialog(open, onClose, closeBtnRef);

  useEffect(() => {
    if (open) {
      setCategory(defaultCategory);
      setError(null);
      setSubmittedMessage(null);
    }
  }, [open, defaultCategory]);

  if (!open) return null;

  const safePagePath = sanitizeFeedbackPagePath(location.pathname);

  const handleResetAndClose = () => {
    setSubject('');
    setDescription('');
    setError(null);
    setSubmittedMessage(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateFeedbackInput({ category, subject, description });
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitFeedback({
        category: validation.data.category,
        subject: validation.data.subject,
        description: validation.data.description,
        pagePath: safePagePath,
      });
      setSubmittedMessage(res.message || 'Thank you for helping us improve Piclaya!');
      setSubject('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send feedback right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      data-testid="feedback-modal"
      className="fixed inset-0 z-50 bg-[#111114]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
    >
      <div className="pc-panel-enter w-full max-w-lg bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border border-[#E5E5EC] dark:border-[#2A2B35] rounded-[16px] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-5 border-b border-[#E5E5EC] dark:border-[#262730] flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-[11px] bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="feedback-modal-title"
                className="text-[20px] font-semibold tracking-[-0.02em] leading-snug"
              >
                Give feedback
              </h2>
              <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] mt-0.5">
                Report a bug, suggest an improvement, or share what you think of Piclaya.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close feedback dialog"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedMessage ? (
          <div className="p-6 sm:p-8 text-center space-y-4" data-testid="feedback-success-state">
            <div className="w-12 h-12 rounded-full bg-[#ECFDF5] dark:bg-[#0F2E22] text-[#059669] dark:text-[#6EE7B7] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[18px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                {submittedMessage}
              </h3>
              <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2] max-w-sm mx-auto leading-relaxed">
                Our team reads every submission during Public Beta to prioritize fixes and improvements.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setSubmittedMessage(null)}
                className="h-10 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-medium hover:border-[#7020F8] transition-colors cursor-pointer"
              >
                Send another
              </button>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="h-10 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[13.5px] font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="feedback-category"
                className="block text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8]"
              >
                Category
              </label>
              <select
                id="feedback-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                disabled={submitting}
                className="w-full h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] focus:outline-none focus:border-[#7020F8]"
              >
                {FEEDBACK_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="feedback-subject"
                  className="block text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8]"
                >
                  Subject
                </label>
                <span className="text-[11.5px] text-[#626270] dark:text-[#A1A1B2] tabular-nums">
                  {subject.trim().length}/{FEEDBACK_SUBJECT_MAX}
                </span>
              </div>
              <input
                id="feedback-subject"
                type="text"
                required
                maxLength={FEEDBACK_SUBJECT_MAX}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={submitting}
                placeholder="Brief summary of the bug or idea"
                className="w-full h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8E9E] focus:outline-none focus:border-[#7020F8]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="feedback-description"
                  className="block text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8]"
                >
                  Details
                </label>
                <span className="text-[11.5px] text-[#626270] dark:text-[#A1A1B2] tabular-nums">
                  {description.trim().length}/{FEEDBACK_DESCRIPTION_MAX}
                </span>
              </div>
              <textarea
                id="feedback-description"
                rows={4}
                required
                maxLength={FEEDBACK_DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                placeholder="What happened, what did you expect, or what would make Piclaya better?"
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8E9E] focus:outline-none focus:border-[#7020F8] resize-y"
              />
            </div>

            <p className="text-[12px] text-[#626270] dark:text-[#A1A1B2]">
              Sent from <code className="font-mono text-[11.5px]">{safePagePath}</code> using your
              signed-in account. Please avoid sharing passwords or private credentials.
            </p>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleResetAndClose}
                disabled={submitting}
                className="h-10 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                data-testid="feedback-submit-button"
                className="inline-flex items-center gap-2 h-10 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[13.5px] font-semibold disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{submitting ? 'Sending…' : 'Send feedback'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
