<script lang="ts">
  import { slide } from 'svelte/transition';
  import { slideOptions } from '#lib/components/accordion.ts';
  import crown from '#lib/features/landing/assets/crown.webp';
  import Icon from '#lib/features/landing/shared/components/Icon.svelte';
  import type { Locale } from '#lib/features/locale/locale.ts';
  import type { BookingCopy } from './booking.copy.ts';
  import { formatDate } from './dates.ts';
  import type { BookingDay } from './days.ts';
  import styles from './Choice.module.css';

  type Props = {
    days: BookingDay[];
    date: string;
    slots: string[];
    time: string;
    timeZone: string;
    locale: Locale;
    c: BookingCopy;
    status: string;
    onday: (date: string) => void;
    ontime: (time: string) => void;
  };

  let { days, date, slots, time, timeZone, locale, c, status, onday, ontime }: Props = $props();

  let all = $state(false);

  // A chosen day further ahead stays visible after the list is shortened.
  const shown = $derived(
    all || days.findIndex((day) => day.date === date) > 13 ? days : days.slice(0, 14)
  );

  const hourOf = (slot: string) =>
    Number(
      new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(
        new Date(slot)
      )
    );
  const soonest = $derived(days.find((day) => !day.closed)?.date);

  const clock = (slot: string) =>
    new Intl.DateTimeFormat(locale === 'tl' ? 'fil-PH' : 'en-PH', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone
    }).format(new Date(slot));

  const parts = $derived(
    [
      {
        name: c.morning,
        icon: 'sunrise' as const,
        times: slots.filter((slot) => hourOf(slot) < 12)
      },
      { name: c.afternoon, icon: 'sun' as const, times: slots.filter((slot) => hourOf(slot) >= 12) }
    ].filter((part) => part.times.length)
  );
</script>

{#if days.length}
  <div class={styles.days}>
    {#each shown as day (day.date)}
      <label class="{styles.day} {styles.lift}">
        <input
          class={styles.hidden}
          type="radio"
          name="dateChoice"
          value={day.date}
          checked={date === day.date}
          disabled={day.closed}
          onchange={() => onday(day.date)}
          aria-label={formatDate(day.date, locale, {
            weekday: 'long',
            month: 'long',
            day: 'numeric'
          }) + (day.closed ? `, ${c.closed}` : '')}
        />
        <span class={styles.small}>{formatDate(day.date, locale, { weekday: 'short' })}</span>
        <span class={styles.dayNumber}>{formatDate(day.date, locale, { day: 'numeric' })}</span>
        <span class={styles.small}>
          {day.closed ? c.closed : formatDate(day.date, locale, { month: 'short' })}
        </span>
      </label>
    {/each}
  </div>
  <button type="button" class={styles.outline} onclick={() => (all = !all)}>
    <Icon name="cal" size={20} />{all ? c.fewerDays : c.moreDays}
  </button>
{/if}

{#if !date && soonest}
  <div class={styles.pick}>
    <svg class={styles.wave} viewBox="0 0 360 54" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 54C0 14 44 0 92 0c40 0 62 20 88 20S228 0 268 0c48 0 92 14 92 54z" />
    </svg>
    <div class={styles.pickBody}>
      <img src={crown} alt="" />
      <svg class={styles.clock} viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r="35" />
        <path d="M38 21v17l12 8" />
      </svg>
      <p class={styles.pickTitle}>{c.pickTitle}</p>
      <p>{c.pickHint}</p>
      <button type="button" onclick={() => onday(soonest)}>
        <Icon name="cal" size={22} stroke={1.8} />{c.soonest}
      </button>
    </div>
  </div>
{/if}

{#if status}
  <p class="{styles.muted} {styles.small}" role="status">{status}</p>
{/if}

{#if parts.length}
  <div class={styles.parts} id="booking-times" transition:slide={slideOptions()}>
    {#each parts as part (part.name)}
      <div>
        <h3 class={styles.subhead}>
          <span class={styles.partIcon}>
            <Icon name={part.icon} size={22} stroke={1.8} />
          </span>{part.name}
        </h3>
        <div class={styles.chips}>
          {#each part.times as slot (slot)}
            <label class="{styles.chip} {styles.time}">
              <input
                class={styles.hidden}
                type="radio"
                name="timeChoice"
                value={slot}
                checked={time === slot}
                onchange={() => ontime(slot)}
              />
              {clock(slot)}
            </label>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}
