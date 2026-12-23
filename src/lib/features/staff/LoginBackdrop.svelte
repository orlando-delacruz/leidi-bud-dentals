<script lang="ts">
  import { crown, lines, tooth } from '#lib/features/landing/opening/opening.art.ts';
  import styles from './LoginBackdrop.module.css';

  const strands = Array.from({ length: 15 }, (_, i) => [i + 1, -(i + 1)]).flat();
</script>

<div class={styles.stage}>
  <svg aria-hidden="true" class={styles.strands} viewBox="0 0 1000 1000" preserveAspectRatio="none">
    {#each strands as n (n)}
      <path d="M{500 + n * 6} 0C{500 + n * 12} 300 {500 + n * 40} 420 {500 + n * 75} 1000" />
    {/each}
  </svg>

  <svg aria-hidden="true" class={styles.mark} viewBox="0 0 200 336">
    <defs>
      <linearGradient
        id="login-gold"
        gradientUnits="userSpaceOnUse"
        x1="20"
        y1="10"
        x2="180"
        y2="320"
      >
        <stop offset="0" stop-color="#fff0c4" />
        <stop offset=".3" stop-color="#dcb055" />
        <stop offset=".55" stop-color="#fbe6ad" />
        <stop offset="1" stop-color="#b17f22" />
      </linearGradient>
      <linearGradient id="login-enamel" x1="0" y1="0" x2=".7" y2="1">
        <stop offset="0" stop-color="#a87a22" />
        <stop offset=".5" stop-color="#6d4a0a" />
        <stop offset="1" stop-color="#3a2604" />
      </linearGradient>
      <linearGradient id="login-shine">
        <stop offset="0" stop-color="#fff" stop-opacity="0" />
        <stop offset=".5" stop-color="#fff3cf" stop-opacity=".5" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <clipPath id="login-tooth"><path d={tooth} /></clipPath>
    </defs>
    <path d={tooth} fill="url(#login-enamel)" />
    <path d={lines} fill="url(#login-gold)" />
    <path d={crown} fill="url(#login-gold)" />
    <g clip-path="url(#login-tooth)">
      <rect class={styles.sheen} x="0" y="90" width="70" height="250" fill="url(#login-shine)" />
    </g>
  </svg>

  <p class={styles.wordmark}>
    <span class={styles.name}>Leidi Bud Dentals</span>
    <span class={styles.login}>Login</span>
  </p>
</div>
