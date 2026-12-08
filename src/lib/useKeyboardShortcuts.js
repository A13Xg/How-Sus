/**
 * useKeyboardShortcuts.js — Global keyboard shortcut handler.
 */
import { useEffect, useCallback } from 'react';

export const SHORTCUTS = [
  { keys: 'Shift+Enter', description: 'Trigger scan' },
  { keys: 'Escape', description: 'Reset / close modal' },
  { keys: 'Ctrl+K', description: 'Focus URL input' },
];

export default function useKeyboardShortcuts({ onScan, onReset, onFocusUrl }) {
  const handler = useCallback((e) => {
    const active = document.activeElement;
    const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName) || !!active?.isContentEditable;
    if (e.key === 'Escape') {
      // Another handler (e.g. a modal) already consumed it
      if (e.defaultPrevented) return;
      // Inside a field, Escape only leaves the field; it must not wipe results
      if (inInput) { active.blur(); return; }
      onReset?.();
      return;
    }
    if (e.shiftKey && e.key === 'Enter') { e.preventDefault(); onScan?.(); return; }
    if (inInput) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      onFocusUrl?.();
      return;
    }
  }, [onScan, onReset, onFocusUrl]);

  useEffect(() => {
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [handler]);
}
