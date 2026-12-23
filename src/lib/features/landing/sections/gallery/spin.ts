import { place, seatStyle, startCard } from './fan.ts';

const SPEED = 0.3; // cards per second
const REST = 2000; // wait after a swipe before moving again

/**
 * Turns the card fan sideways without end. A finger or mouse drag and a sideways
 * touchpad swipe move it by hand; hover, keyboard focus and `paused` hold it.
 */
export function spin(paused: () => boolean) {
  return (fan: HTMLElement) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const cards = [...fan.querySelectorAll<HTMLElement>('[data-card]')];
    let front: number = startCard;
    let target: number | null = null;
    let last = 0;
    let frame = 0;
    let restUntil = 0;
    let dragX: number | null = null;
    let dragged = false;
    let seen = false;

    const draw = () =>
      cards.forEach((card, index) => {
        card.style.cssText = seatStyle(place(index, front, cards.length));
      });
    // A card travels about 71% of its width from one seat to the next.
    const move = (pixels: number) => {
      target = null;
      front += pixels / (fan.offsetWidth * 0.71);
      restUntil = performance.now() + REST;
      draw();
    };

    const tick = (now: number) => {
      const seconds = Math.min(now - last, 100) / 1000;
      last = now;
      if (target !== null) {
        const gap = place(target, front, cards.length);
        front += still.matches ? gap : gap * Math.min(1, seconds * 8);
        if (Math.abs(gap) < 0.01) target = null;
        draw();
      } else if (
        dragX === null &&
        now >= restUntil &&
        !still.matches &&
        !paused() &&
        !fan.querySelector(':focus-visible') &&
        !(matchMedia('(hover: hover)').matches && fan.querySelector('[data-card]:hover'))
      ) {
        front += SPEED * seconds;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };

    const down = (event: PointerEvent) => {
      dragX = event.clientX;
      dragged = false;
    };
    const drag = (event: PointerEvent) => {
      if (dragX === null) return;
      const moved = dragX - event.clientX;
      if (!dragged && Math.abs(moved) < 6) return;
      // A finger stays captured by itself; a mouse has to be held on to.
      if (!dragged && event.pointerType === 'mouse') fan.setPointerCapture(event.pointerId);
      dragged = true;
      dragX = event.clientX;
      move(moved);
    };
    const up = () => (dragX = null);
    // The click that ends a drag must not open the photo.
    const click = (event: MouseEvent) => {
      if (dragged && event.detail) event.stopPropagation();
    };
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      move(event.deltaX);
    };
    // Tabbing to a card brings it to the front.
    const focus = (event: FocusEvent) => {
      const card = event.target as HTMLElement;
      if (card.matches(':focus-visible')) target = cards.indexOf(card);
    };

    const visibility = new IntersectionObserver(([entry]) => {
      if (entry!.isIntersecting === seen) return;
      seen = entry!.isIntersecting;
      cancelAnimationFrame(frame);
      if (seen) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });

    visibility.observe(fan);
    fan.addEventListener('pointerdown', down);
    fan.addEventListener('pointermove', drag);
    fan.addEventListener('pointerup', up);
    fan.addEventListener('pointercancel', up);
    fan.addEventListener('pointerleave', up);
    fan.addEventListener('click', click, true);
    fan.addEventListener('wheel', wheel, { passive: false });
    fan.addEventListener('focusin', focus);

    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      fan.removeEventListener('pointerdown', down);
      fan.removeEventListener('pointermove', drag);
      fan.removeEventListener('pointerup', up);
      fan.removeEventListener('pointercancel', up);
      fan.removeEventListener('pointerleave', up);
      fan.removeEventListener('click', click, true);
      fan.removeEventListener('wheel', wheel);
      fan.removeEventListener('focusin', focus);
    };
  };
}
