<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import type { CalendarAppointment } from '#lib/server/calendar.ts';
  import PatientUpdateForm from '#lib/features/messages/PatientUpdateForm.svelte';
  import type { PatientUpdate } from '#lib/server/appointment-notices.ts';
  import SlotPicker from './SlotPicker.svelte';
  import { formatDate, formatTime, statusLabels } from './format.ts';
  import styles from './Calendar.module.css';

  interface Props {
    visit: CalendarAppointment;
    branch: { id: string; name: string; timeZone: string };
    date: string;
    refresh: unknown;
    update?: PatientUpdate;
  }

  let { visit, branch, date, refresh, update }: Props = $props();

  // The parent re-creates this panel for another visit, so these start over.
  let moving = $state(false);
  let moveDate = $state(untrack(() => date));

  const open = $derived(visit.status === 'pending' || visit.status === 'confirmed');
</script>

{#snippet target()}
  <input type="hidden" name="appointmentId" value={visit.id} />
  <input type="hidden" name="branchId" value={branch.id} />
{/snippet}

<aside class="{styles.card} {styles.detail}" aria-label="Selected visit">
  <header class={styles.detailHead}>
    <div>
      <h2>{visit.patientName}</h2>
      <p class={styles.muted}>{visit.serviceNameEn}</p>
    </div>
    <span class="{styles.status} {styles[visit.status]}">{statusLabels[visit.status]}</span>
  </header>

  <dl class={styles.facts}>
    <dt>When</dt>
    <dd>
      {formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' })},
      {formatTime(visit.startsAt, branch.timeZone)} to {formatTime(visit.endsAt, branch.timeZone)}
    </dd>
    <dt>Branch</dt>
    <dd>{branch.name}</dd>
    {#if visit.patientPhone}
      <dt>Phone</dt>
      <dd>{visit.patientPhone}</dd>
    {/if}
    {#if visit.patientEmail}
      <dt>Email</dt>
      <dd>{visit.patientEmail}</dd>
    {/if}
    <dt>Booked</dt>
    <dd>{visit.source === 'guest' ? 'Online by the patient' : 'By clinic staff'}</dd>
  </dl>

  {#if visit.patientNote}
    <div class={styles.note}>
      <strong>Message from the patient</strong>
      <p>{visit.patientNote}</p>
    </div>
  {/if}

  {#if open}
    <div class={styles.actions}>
      {#if visit.status === 'pending'}
        <form method="POST" action="?/confirm" use:enhance>
          {@render target()}
          <input type="hidden" name="date" value={date} />
          <button type="submit" class={styles.button}>Confirm</button>
        </form>
        <form method="POST" action="?/decline" use:enhance>
          {@render target()}
          <input type="hidden" name="date" value={date} />
          <button type="submit" class="{styles.button} {styles.quiet}">Decline</button>
        </form>
      {/if}
      <button
        type="button"
        class="{styles.button} {styles.quiet}"
        aria-expanded={moving}
        onclick={() => (moving = !moving)}
      >
        Move
      </button>
      <form method="POST" action="?/cancel" use:enhance>
        {@render target()}
        <input type="hidden" name="date" value={date} />
        <button type="submit" class="{styles.button} {styles.danger}">Cancel visit</button>
      </form>
    </div>

    {#if moving}
      <form method="POST" action="?/reschedule" use:enhance class={styles.move}>
        {@render target()}
        <input type="hidden" name="serviceId" value={visit.serviceId} />
        <label class={styles.field}>
          <span>New date</span>
          <input type="date" name="date" class={styles.control} bind:value={moveDate} required />
        </label>
        <SlotPicker
          branchId={branch.id}
          serviceId={visit.serviceId}
          date={moveDate}
          timeZone={branch.timeZone}
          exclude={visit.id}
          {refresh}
        />
        <button type="submit" class={styles.button}>Move visit</button>
      </form>
    {/if}
  {/if}

  {#if update}
    {#key update.eventId}
      <PatientUpdateForm
        {update}
        patientName={visit.patientName}
        pending={visit.status === 'pending'}
        branchName={branch.name}
        startsAt={visit.startsAt}
        timeZone={branch.timeZone}
        phone={visit.patientPhone}
        email={visit.patientEmail}
      />
    {/key}
  {/if}
</aside>
