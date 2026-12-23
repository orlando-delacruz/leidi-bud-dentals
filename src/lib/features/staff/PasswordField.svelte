<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';
  import styles from './StaffLogin.module.css';

  interface Props extends HTMLInputAttributes {
    id: string;
    label: string;
    invalid?: boolean;
  }

  let { id, label, invalid = false, ...rest }: Props = $props();

  let shown = $state(false);
</script>

<div class={styles.field}>
  <label for={id}>{label}</label>
  <div class="{styles.box} {invalid ? styles.invalid : ''}">
    <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="3" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
    <input
      {...rest}
      {id}
      type={shown ? 'text' : 'password'}
      required
      aria-invalid={invalid ? 'true' : undefined}
    />
    <button
      type="button"
      class={styles.reveal}
      aria-label="{shown ? 'Hide' : 'Show'} {label.toLowerCase()}"
      onclick={() => (shown = !shown)}
    >
      <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="3" />
        {#if shown}<path d="m4 4 16 16" />{/if}
      </svg>
    </button>
  </div>
</div>
