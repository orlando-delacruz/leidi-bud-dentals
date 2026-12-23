<script lang="ts">
  import crown from '../../assets/crown.webp';
  import dentist from '../../assets/dentist.webp';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './Hero.copy.ts';
  import styles from './HeroPortrait.module.css';

  const c = useCopy(copy);
</script>

<div class={styles.portrait}>
  <svg class={styles.enamel} data-opening-target="tooth" aria-hidden="true" viewBox="0 0 560 680">
    <defs>
      <linearGradient id="enamel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f0d79a"></stop>
        <stop offset=".55" stop-color="#c79a3b"></stop>
        <stop offset="1" stop-color="#7a5512"></stop>
      </linearGradient>
      <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#c79a3b"></stop>
        <stop offset=".5" stop-color="#886217"></stop>
        <stop offset="1" stop-color="#c79a3b"></stop>
      </linearGradient>
    </defs>
    <path
      d="M280 196C226 150 160 134 104 158 40 186 14 256 22 338c8 84 48 150 66 226 12 50 18 96 30 150h324c12-54 18-100 30-150 18-76 58-142 66-226 8-82-18-152-82-180-56-24-122-8-176 38z"
      fill="url(#enamel)"
      stroke="url(#rim)"
      stroke-width="12"
    ></path>
  </svg>
  <img
    class={styles.crown}
    data-opening-target="crown"
    src={crown}
    alt=""
    width="800"
    height="411"
  />
  <img class={styles.dentist} src={dentist} alt={$c.portraitAlt} width="704" height="958" />
</div>
