import type { Attachment } from 'svelte/attachments';

/**
 * Plays the entrance motion inside an element once, when it scrolls into view.
 * data-reveal="wait" keeps it invisible, "play" runs the motion (see landing.module.css).
 * Without this script, or for content already on screen, everything shows its finished look.
 */
export const reveal: Attachment<HTMLElement> = (element) => {
  // With motion turned off there is nothing to play, so nothing is hidden first.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (element.getBoundingClientRect().top < window.innerHeight) return;

  element.dataset.reveal = 'wait';

  const watcher = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      element.dataset.reveal = 'play';
      watcher.disconnect();
    },
    { rootMargin: '0px 0px -12% 0px' }
  );
  watcher.observe(element);

  return () => watcher.disconnect();
};
