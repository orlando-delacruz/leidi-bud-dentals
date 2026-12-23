<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import type { IconName } from '../lib/icons.ts';
  import Icon from './Icon.svelte';
  import styles from './Button.module.css';

  type Props = {
    variant?: 'primary' | 'outline';
    size?: 'md' | 'lg';
    icon?: IconName;
    href?: string;
    class?: string;
    children: Snippet;
  } & Omit<HTMLAnchorAttributes & HTMLButtonAttributes, 'href' | 'class' | 'children'>;

  let {
    variant = 'primary',
    size = 'md',
    icon,
    href,
    class: extra = '',
    children,
    ...rest
  }: Props = $props();

  const classes = $derived(`${styles.button} ${styles[variant]} ${styles[size]} ${extra}`);
</script>

{#snippet content()}
  {#if icon}<Icon name={icon} size={size === 'lg' ? 24 : 22} />{/if}
  {@render children()}
{/snippet}

{#if href}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolve() or external URLs -->
  <a {...rest} {href} class={classes} data-lift>{@render content()}</a>
{:else}
  <button type="button" {...rest} class={classes} data-lift>{@render content()}</button>
{/if}
