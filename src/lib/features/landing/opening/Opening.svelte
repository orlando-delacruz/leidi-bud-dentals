<script lang="ts">
  import { onMount } from 'svelte';
  import { strands } from '../sections/hero/strands.ts';
  import { crown, lines, tooth, wave } from './opening.art.ts';
  import styles from './Opening.module.css';

  // Coming from another page of the site is not a page load, so it does not play.
  if (typeof document !== 'undefined') document.documentElement.dataset.opening ??= 'seen';

  let finished = $state(false);

  onMount(() => {
    const root = document.documentElement;
    const finish = () => (finished = true);

    if (root.dataset.opening === 'seen' || root.dataset.opening === 'done') finish();
    else document.addEventListener('opening-done', finish, { once: true });

    return () => {
      document.removeEventListener('opening-done', finish);
      root.dataset.opening = 'seen';
      document.dispatchEvent(new Event('opening-done'));
    };
  });
</script>

{#if !finished}
  <!--
    Runs before the first paint and does not wait for the app code, so the opening
    can never get stuck. States on <html data-opening>: play, land, done, skip, seen.
  -->
  <script>
    (function () {
      var root = document.documentElement;
      if (root.dataset.opening) return;

      var seen = Boolean(location.hash) || matchMedia('(prefers-reduced-motion: reduce)').matches;
      root.dataset.opening = seen ? 'seen' : 'play';
      if (seen) return;

      var skipOn = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
      var timer = setTimeout(finish, 6000);

      function finish() {
        clearTimeout(timer);
        document.removeEventListener('animationstart', onStart);
        document.removeEventListener('animationend', onEnd);
        skipOn.forEach(function (name) {
          removeEventListener(name, skip);
        });
        if (root.dataset.opening !== 'seen') root.dataset.opening = 'done';
        document.dispatchEvent(new Event('opening-done'));
      }

      function skip() {
        if (root.dataset.opening === 'play') root.dataset.opening = 'skip';
      }

      // Send a logo part to its twin in the homepage picture, wherever that is on this screen.
      function aim(part, scale, x, y) {
        part.style.setProperty('--to', 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')');
      }

      function measure() {
        var overlay = document.getElementById('opening');
        var enamel = document.querySelector('[data-opening-target="tooth"]');
        var crown = document.querySelector('[data-opening-target="crown"]');
        if (!overlay || !enamel || !crown) return;

        var mark = overlay.querySelector('[data-part="mark"]').getBoundingClientRect();
        var unit = mark.width / 200;
        var box = enamel.getBoundingClientRect();
        // Sideways phones: the picture is below the screen, so the logo fades where it is.
        if (box.top + box.width * 0.4 > innerHeight) return;
        var size = ((box.width / 560) * 530.6) / 188.8;
        aim(
          overlay.querySelector('[data-part="tooth"]'),
          size / unit,
          box.left + box.width / 2 - 100.8 * size - mark.left,
          box.top + (box.width / 560) * 140.8 - 107.6 * size - mark.top
        );

        box = crown.getBoundingClientRect();
        size = (box.width * 0.685) / 137.5;
        aim(
          overlay.querySelector('[data-part="crown"]'),
          size / unit,
          box.left + box.width * 0.495 - 99 * size - mark.left,
          box.top + box.height * 0.573 - 59 * size - mark.top
        );
      }

      function onStart(event) {
        if (event.target.dataset.part === 'tooth') measure();
        if (event.target.id === 'opening' && root.dataset.opening === 'play') {
          root.dataset.opening = 'land';
        }
      }

      function onEnd(event) {
        if (event.target.id === 'opening') finish();
      }

      document.addEventListener('animationstart', onStart);
      document.addEventListener('animationend', onEnd);
      skipOn.forEach(function (name) {
        addEventListener(name, skip, { passive: true });
      });
    })();
  </script>

  <div id="opening" class={styles.opening} aria-hidden="true" data-testid="opening">
    <svg class={styles.strands} viewBox="0 0 1440 800" preserveAspectRatio="xMidYMax slice">
      {#each ['', 'translate(1440 0) scale(-1 1)'] as side (side)}
        <g transform={side || undefined}>
          {#each strands as strand (strand.d)}
            <path d={strand.d}></path>
          {/each}
        </g>
      {/each}
    </svg>

    <div class={styles.stage}>
      <div class={styles.mark} data-part="mark">
        <div class={styles.shadow}></div>

        <div class={styles.tooth} data-part="tooth">
          <svg class={styles.settle} viewBox="0 0 200 336">
            <defs>
              <linearGradient
                id="opening-gold"
                gradientUnits="userSpaceOnUse"
                x1="10"
                y1="108"
                x2="190"
                y2="322"
              >
                <stop offset="0" stop-color="#d9ae4c"></stop>
                <stop offset=".45" stop-color="#a87a22"></stop>
                <stop offset="1" stop-color="#7a5512"></stop>
              </linearGradient>
              <linearGradient id="opening-shine">
                <stop offset="0" stop-color="#fff6da" stop-opacity="0"></stop>
                <stop offset=".5" stop-color="#fff6da" stop-opacity=".85"></stop>
                <stop offset="1" stop-color="#fff6da" stop-opacity="0"></stop>
              </linearGradient>
              <clipPath id="opening-tooth"><path d={tooth}></path></clipPath>
            </defs>

            <path d={tooth} fill="url(#opening-gold)"></path>
            <g clip-path="url(#opening-tooth)">
              <g class={styles.rise}>
                <path class={styles.waveBack} d={wave(9, 170)}></path>
                <path class={styles.waveFront} d={wave(8, 130)}></path>
              </g>
            </g>
            <path d={lines} fill="url(#opening-gold)"></path>
            <g clip-path="url(#opening-tooth)">
              <g transform="skewX(-18)">
                <rect
                  class={styles.shine}
                  x="-30"
                  y="80"
                  width="60"
                  height="270"
                  fill="url(#opening-shine)"
                ></rect>
              </g>
            </g>
          </svg>
        </div>

        <div class={styles.crown} data-part="crown">
          <svg class={styles.drop} viewBox="0 0 200 336">
            <path d={crown} fill="#9a6e1c"></path>
          </svg>
        </div>
      </div>

      <p class={styles.name}>
        Leidi Bud Dentals
        <span class={styles.nameFill}>Leidi Bud Dentals</span>
      </p>
    </div>
  </div>
{/if}
