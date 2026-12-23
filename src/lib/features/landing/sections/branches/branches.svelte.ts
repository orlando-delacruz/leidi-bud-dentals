// No type annotations here: ESLint does not parse TypeScript in .svelte.ts files.
import { overview, spots } from './branches.data.ts';

/** Chosen branch and map position, shared by the list, the pins and the zoom buttons. */
export function createBranchMap() {
  let branch = $state(0);
  let zoom = $state(1);
  let away = $state(true);

  const centre = $derived(away ? overview : (spots[branch] ?? spots[0]).at);
  const mapMove = $derived(
    `translate(${((400 - centre[0]) * zoom).toFixed(1)}px, ${((310 - centre[1]) * zoom).toFixed(1)}px) scale(${zoom})`
  );
  const pinScale = $derived(`scale(${(1 / zoom).toFixed(3)})`);

  return {
    get branch() {
      return branch;
    },
    get mapMove() {
      return mapMove;
    },
    get pinScale() {
      return pinScale;
    },
    show(index = 0) {
      branch = index;
      zoom = 1.6;
      away = false;
    },
    zoomIn() {
      zoom = Math.min(2.4, zoom + 0.4);
    },
    zoomOut() {
      if (zoom <= 1.4) away = true;
      zoom = Math.max(1, zoom - 0.4);
    }
  };
}
