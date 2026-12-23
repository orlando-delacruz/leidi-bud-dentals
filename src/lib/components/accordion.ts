import type { Attachment } from 'svelte/attachments';
import { cubicOut } from 'svelte/easing';

const DURATION = 320;

function duration(): number {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : DURATION;
}

/** Options for `transition:slide` on an accordion panel. */
export function slideOptions() {
  return { duration: typeof window === 'undefined' ? 0 : duration(), easing: cubicOut };
}

const closers = new WeakMap<HTMLDetailsElement, () => void>();

/**
 * Animates a <details> open and closed. Elements with the same `name` stay exclusive:
 * the attribute is moved to data-group so the browser does not snap the others shut.
 * Without this script the native element still works.
 */
export const smoothDetails: Attachment<HTMLDetailsElement> = (details) => {
  const summary = details.querySelector('summary')!;
  const group = details.getAttribute('name');
  let animation: Animation | undefined;

  if (group) {
    details.removeAttribute('name');
    details.dataset.group = group;
  }

  function slide(open: boolean): void {
    const from = details.offsetHeight;
    animation?.cancel();
    details.open = open;
    const to = details.offsetHeight;
    details.open = true; // keep the content rendered while it moves
    details.toggleAttribute('data-closing', !open);
    details.style.overflow = 'hidden';

    animation = details.animate(
      { height: [`${from}px`, `${to}px`] },
      { duration: duration(), easing: 'cubic-bezier(0.33, 1, 0.68, 1)' }
    );
    animation.onfinish = () => {
      details.open = open;
      details.removeAttribute('data-closing');
      details.style.overflow = '';
    };
  }

  function onClick(event: MouseEvent): void {
    event.preventDefault();
    const open = !details.open || details.hasAttribute('data-closing');

    if (open && group) {
      for (const other of document.querySelectorAll<HTMLDetailsElement>(
        `details[data-group="${group}"][open]`
      )) {
        if (other !== details) closers.get(other)?.();
      }
    }

    slide(open);
  }

  closers.set(details, () => slide(false));
  summary.addEventListener('click', onClick);

  return () => {
    summary.removeEventListener('click', onClick);
    animation?.cancel();
  };
};
