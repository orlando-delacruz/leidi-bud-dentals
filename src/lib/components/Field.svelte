<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';
  import styles from './Field.module.css';

  interface Props extends Omit<HTMLInputAttributes, 'id' | 'value'> {
    id: string;
    label: string;
    value?: string;
    hint?: string;
    error?: string;
    requiredLabel?: string;
  }

  let {
    id,
    label,
    value = $bindable(''),
    hint,
    error,
    requiredLabel = 'required',
    class: className = '',
    required = false,
    ...rest
  }: Props = $props();

  const hintId = $derived(`${id}-hint`);
  const errorId = $derived(`${id}-error`);
  const describedBy = $derived(
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined
  );
</script>

<div class="{styles.field} {className}">
  <label class={styles.label} for={id}>
    {label}
    {#if required}
      <span class={styles.required} aria-hidden="true">*</span>
      <span class="sr-only"> ({requiredLabel})</span>
    {/if}
  </label>

  <input
    {id}
    bind:value
    {...rest}
    {required}
    class="{styles.input} {error ? styles.invalid : ''}"
    aria-invalid={error ? 'true' : undefined}
    aria-describedby={describedBy}
  />

  {#if hint}
    <p class={styles.hint} id={hintId}>{hint}</p>
  {/if}

  {#if error}
    <p class={styles.error} id={errorId} aria-live="polite">{error}</p>
  {/if}
</div>
