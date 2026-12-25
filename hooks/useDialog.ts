"use client";
import * as React from "react";

/** Open dialogs, front one last. Only the front one listens to the keyboard. */
const open: symbol[] = [];

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

/**
 * Keyboard manners for a dialog: Escape closes it, Tab stays inside it, and
 * focus goes back to where it was once it closes.
 */
export function useDialog(panel: React.RefObject<HTMLElement | null>, isOpen: boolean, onClose: () => void) {
  const close = React.useRef(onClose);
  React.useEffect(() => {
    close.current = onClose;
  });

  React.useEffect(() => {
    if (!isOpen) return;
    const me = Symbol("dialog");
    const before = document.activeElement as HTMLElement | null;
    open.push(me);

    const items = () => [...(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.tabIndex >= 0 && el.offsetParent !== null);
    const start = setTimeout(() => {
      if (!panel.current?.contains(document.activeElement)) (panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? items()[0])?.focus();
    }, 60);

    const onKey = (e: KeyboardEvent) => {
      if (open[open.length - 1] !== me) return;
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab") return;
      const list = items();
      if (!list.length) return;
      const at = list.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? list.length - 1 : -1) : at === list.length - 1 || at === -1 ? 0 : -1;
      if (next === -1) return; // the browser's own order is fine in the middle
      e.preventDefault();
      list[next].focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(start);
      window.removeEventListener("keydown", onKey);
      open.splice(open.indexOf(me), 1);
      before?.focus?.({ preventScroll: true });
    };
  }, [isOpen, panel]);
}
