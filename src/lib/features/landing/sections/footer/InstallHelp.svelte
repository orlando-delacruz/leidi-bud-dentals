<script lang="ts">
  import { getContext } from 'svelte';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import Icon from '../../shared/components/Icon.svelte';
  import styles from './InstallHelp.module.css';
  import { smoothDetails } from '#lib/components/accordion.ts';

  const { t } = getContext<LocaleContext>(LOCALE_CONTEXT);

  const steps = $derived([
    { icon: 'mobile', title: 'iPhone', text: $t.install.ios },
    { icon: 'download', title: 'Android', text: $t.install.android },
    { icon: 'offline', title: $t.install.offline, text: $t.install.note }
  ] as const);
</script>

<div class={styles.wrap}>
  <details class={styles.install} {@attach smoothDetails}>
    <summary>
      <span class={styles.badge}><Icon name="download" size={24} stroke={1.8} /></span>
      <span class={styles.label}>
        <span class={styles.title}>{$t.install.title}</span>
        <span class={styles.hint}>{$t.install.hint}</span>
      </span>
      <span class={styles.toggle}><Icon name="plus" size={20} stroke={2} /></span>
    </summary>
    <ul class={styles.steps}>
      {#each steps as step (step.icon)}
        <li>
          <span class={styles.stepTitle}>
            <Icon name={step.icon} size={20} stroke={1.8} />{step.title}
          </span>
          <p>{step.text}</p>
        </li>
      {/each}
    </ul>
  </details>
</div>
