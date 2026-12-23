<script lang="ts">
  import Icon from '../../shared/components/Icon.svelte';
  import styles from './GalleryCaption.module.css';

  let { text }: { text: string } = $props();
</script>

<span class={styles.caption}>
  <span class={styles.badge}><Icon name="tooth" size={22} /></span>
  {text}
</span>
