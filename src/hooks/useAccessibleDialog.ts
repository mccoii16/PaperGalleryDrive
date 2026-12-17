import { useEffect, useRef, type RefObject } from 'react';

/**
 * Provides consistent dialog keyboard accessibility:
 * - Captures the element that held focus before the dialog opened
 * - Moves focus into the dialog container or preferred focus target on open
 * - Closes the dialog when Escape is pressed
 * - Restores focus to the triggering element when the dialog closes
 */
export function useAccessibleDialog(
  isOpen: boolean,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
): void {
  const triggerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const active = document.activeElement;
    triggerRef.current = active instanceof HTMLElement ? active : null;

    const focusTimer = window.requestAnimationFrame(() => {
      initialFocusRef?.current?.focus({ preventScroll: true });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      const prev = triggerRef.current;
      if (prev && prev.isConnected) {
        window.requestAnimationFrame(() => {
          prev.focus({ preventScroll: true });
        });
      }
      triggerRef.current = null;
    };
  }, [isOpen, initialFocusRef]);
}
