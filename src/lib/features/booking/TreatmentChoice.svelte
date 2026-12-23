<script lang="ts">
  import { untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { formatPrice } from '#lib/features/clinic/format.ts';
  import Icon from '#lib/features/landing/shared/components/Icon.svelte';
  import type { IconName } from '#lib/features/landing/shared/lib/icons.ts';
  import type { Locale } from '#lib/features/locale/locale.ts';
  import type { PublicGroup, PublicOffering } from '#lib/server/public-clinic.ts';
  import type { BookingCopy } from './booking.copy.ts';
  import styles from './Choice.module.css';

  type Props = {
    groups: PublicGroup[];
    offerings: PublicOffering[];
    selected: string;
    note: string;
    noteError: string | undefined;
    locale: Locale;
    c: BookingCopy;
    onpick: (id: string) => void;
    onnote: (value: string) => void;
    /** The sheet was left with its button, on phones. */
    ondone: () => void;
  };

  let { groups, offerings, selected, note, noteError, locale, c, onpick, onnote, ondone }: Props =
    $props();

  let groupId = $state(
    untrack(() => offerings.find((item) => item.serviceId === selected)?.groupId ?? '')
  );

  // Only groups that the chosen branch actually offers.
  const shown = $derived(
    groups.filter((group) => offerings.some((item) => item.groupId === group.id))
  );
  const activeId = $derived(
    shown.some((group) => group.id === groupId) ? groupId : (shown[0]?.id ?? '')
  );
  const rows = $derived(offerings.filter((item) => item.groupId === activeId));
  const chosen = $derived(offerings.find((item) => item.serviceId === selected));

  // On phones the list opens as a sheet. On wider screens the dialog is always in the page.
  const phone = new MediaQuery('max-width: 899.98px', false);
  let sheet: HTMLDialogElement;

  function openGroup(id: string): void {
    groupId = id;
    if (phone.current) sheet.showModal();
  }

  export function close(): void {
    if (sheet.open) sheet.close();
  }

  $effect(() => {
    if (!phone.current) close();
  });

  const icons: Record<string, IconName> = {
    checkup: 'check',
    fillings: 'fill',
    rootcanal: 'root',
    crowns: 'crown',
    dentures: 'dent',
    braces: 'brace',
    veneers: 'veneer',
    whitening: 'white',
    others: 'msg'
  };
  const activeName = $derived.by(() => {
    const group = shown.find((item) => item.id === activeId);
    return (locale === 'tl' ? group?.nameTl : group?.nameEn) ?? c.what;
  });

  const subgroup = (item: PublicOffering) => (locale === 'tl' ? item.subgroupTl : item.subgroupEn);
</script>

<div class={styles.chips} role="group" aria-label={c.what}>
  {#each shown as group (group.id)}
    <button
      type="button"
      class={styles.chip}
      data-group={group.id}
      aria-pressed={activeId === group.id}
      data-chosen={chosen?.groupId === group.id || undefined}
      onclick={() => openGroup(group.id)}
    >
      <span class={styles.chipIcon}><Icon name={icons[group.id] ?? 'tooth'} size={30} /></span>
      {locale === 'tl' ? group.nameTl : group.nameEn}
    </button>
  {/each}
</div>

<dialog class={styles.sheet} bind:this={sheet} aria-label={activeName}>
  <div class={styles.sheetHead}>
    <h3>{activeName}</h3>
    <button type="button" class={styles.sheetClose} aria-label={c.close} onclick={close}>
      <Icon name="close" size={24} stroke={2} />
    </button>
  </div>
  <div class={styles.sheetBody}>
    {#key activeId}
      <div class={styles.rows}>
        {#each rows as item, index (item.serviceId)}
          {#if subgroup(item) && (index === 0 || subgroup(rows[index - 1]!) !== subgroup(item))}
            <h3 class={styles.subhead}>{subgroup(item)}</h3>
          {/if}
          <label class={styles.row} style:animation-delay="{Math.min(index, 8) * 35}ms">
            <input
              class={styles.hidden}
              type="radio"
              name="serviceChoice"
              value={item.serviceId}
              checked={selected === item.serviceId}
              onchange={() => onpick(item.serviceId)}
              onclick={() => selected === item.serviceId && onpick(item.serviceId)}
            />
            <span class={styles.dot} aria-hidden="true"></span>
            <span class={styles.rowText}>
              <span class={styles.rowName}>{locale === 'tl' ? item.nameTl : item.nameEn}</span>
              {#if item.descriptionEn}
                <span class="{styles.muted} {styles.small}">
                  {locale === 'tl' ? item.descriptionTl : item.descriptionEn}
                </span>
              {/if}
            </span>
            <span class={styles.price}>{formatPrice(item.priceMin, item.priceMax, locale)}</span>
          </label>
        {/each}
      </div>
    {/key}

    {#if chosen?.requiresNote}
      <label class={styles.note}>
        {chosen.nameEn === 'I have a question' ? c.noteQuestion : c.noteService}
        <textarea
          name="note"
          rows="4"
          maxlength="300"
          value={note}
          oninput={(event) => onnote(event.currentTarget.value)}
          data-testid="booking-note"
          aria-invalid={noteError ? 'true' : undefined}></textarea>
        <span class="{styles.muted} {styles.small}">{c.noteHint}</span>
        {#if noteError}<span class={styles.error}>{noteError}</span>{/if}
      </label>
    {/if}
    {#if rows.some((item) => item.serviceId === selected)}
      <button
        type="button"
        class={styles.sheetDone}
        onclick={() => {
          close();
          ondone();
        }}
      >
        {chosen?.requiresNote ? c.next : c.done}
      </button>
    {/if}
  </div>

  <div class={styles.tip} role="note">
    <span class={styles.tipIcon} aria-hidden="true">
      <span class={styles.info}><Icon name="info" size={22} stroke={1.8} /></span>
      <span class={styles.peso}>₱</span>
    </span>
    <p>
      <strong>{c.priceTitle}</strong>
      <span>{c.priceNote}</span>
    </p>
  </div>
</dialog>
