<script lang="ts">
  import styles from './VisitSummary.module.css';

  import Icon from '#lib/features/landing/shared/components/Icon.svelte';

  type Line = {
    label: string;
    value: string;
    empty: string;
    /** Phones only: a line the wide layout does not repeat, and a button to change an answer. */
    phoneOnly?: boolean;
    edit?: { label: string; run: () => void } | undefined;
  };

  let { lines }: { lines: Line[] } = $props();
</script>

<dl class={styles.list}>
  {#each lines as line (line.label)}
    <div class="{styles.line} {line.phoneOnly ? styles.phoneOnly : ''}">
      <dt>{line.label}</dt>
      <!-- The key replays the slide-in whenever the line changes. -->
      {#key line.value}
        <dd class={line.value ? styles.filled : styles.empty}>{line.value || line.empty}</dd>
      {/key}
      {#if line.edit}
        <dd class={styles.edit}>
          <button
            type="button"
            aria-label="{line.edit.label}: {line.label}"
            onclick={line.edit.run}
          >
            <Icon name="edit" size={20} stroke={1.8} />
          </button>
        </dd>
      {/if}
    </div>
  {/each}
</dl>
