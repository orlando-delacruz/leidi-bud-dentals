<script lang="ts">
  import logo from '../../assets/logo.webp';
  import styles from './Brand.module.css';

  let { tagline, size = 'md' }: { tagline: string; size?: 'md' | 'lg' } = $props();
</script>

<span class="{styles.brand} {styles[size]}">
  <img class={styles.logo} src={logo} alt="" width="34" height="57" />
  <span>
    <span class={styles.name}>Leidi Bud Dentals</span>
    <span class={styles.tagline}>{tagline}</span>
  </span>
</span>
