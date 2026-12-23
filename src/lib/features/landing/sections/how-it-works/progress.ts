import type { Attachment } from 'svelte/attachments';

/** Reports how many steps have their top above two thirds of the window. */
export function followSteps(report: (lit: number) => void): Attachment<HTMLElement> {
  return (steps) => {
    function measure(): void {
      const line = window.innerHeight * 0.66;
      report(
        [...steps.querySelectorAll('li')].filter((item) => item.getBoundingClientRect().top < line)
          .length
      );
    }

    const frame = requestAnimationFrame(measure);
    window.addEventListener('scroll', measure, { passive: true, capture: true });
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', measure, { capture: true });
      window.removeEventListener('resize', measure);
    };
  };
}
