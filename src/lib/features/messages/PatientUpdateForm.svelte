<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PatientUpdate } from '#lib/server/appointment-notices.ts';
  import { updateMessage, type MessageLocale } from './templates.ts';
  import styles from './PatientUpdateForm.module.css';

  interface Props {
    update: PatientUpdate;
    patientName: string;
    pending: boolean;
    branchName: string;
    startsAt: string;
    timeZone: string;
    phone: string | null;
    email: string | null;
  }

  let { update, patientName, pending, branchName, startsAt, timeZone, phone, email }: Props =
    $props();

  let channel = $state<'sms' | 'email'>('sms');
  let locale = $state<MessageLocale>('en');

  const labels = {
    queued: 'Queued',
    sending: 'Sending',
    accepted: 'Accepted',
    delivered: 'Delivered',
    failed: 'Failed',
    unknown: 'Needs verification',
    skipped: 'Missing contact'
  };
  const titles = {
    confirmed: 'Send the confirmation',
    declined: 'Send the decline notice',
    cancelled: 'Send the cancellation notice',
    rescheduled: 'Send the new time',
    reopened: 'Send the reopening notice'
  };

  const message = $derived(
    updateMessage({ kind: update.kind, pending, branchName, startsAt, timeZone }, locale)
  );
  const destination = $derived(channel === 'sms' ? phone : email);
  const already = $derived(update.deliveries.some((delivery) => delivery.channel === channel));
  const keep = () => {
    return async ({ update: apply }: { update: (options: { reset: boolean }) => Promise<void> }) =>
      apply({ reset: false });
  };
</script>

<section class={styles.update} data-testid="patient-update-{update.appointmentId}">
  <h3>{titles[update.kind]}</h3>

  <form method="POST" action="?/sendUpdate" use:enhance={keep} class={styles.form}>
    <input type="hidden" name="appointmentId" value={update.appointmentId} />
    <input type="hidden" name="eventId" value={update.eventId} />

    <div class={styles.choices}>
      <label>
        <span>Channel</span>
        <select name="channel" bind:value={channel}>
          <option value="sms">SMS</option>
          <option value="email">Email</option>
        </select>
      </label>
      <label>
        <span>Language</span>
        <select name="locale" bind:value={locale}>
          <option value="en">English</option>
          <option value="tl">Tagalog</option>
        </select>
      </label>
    </div>

    <p class={styles.preview}>{message}</p>

    {#if !destination}
      <p class={styles.note}>
        {patientName} has no {channel === 'sms' ? 'phone number' : 'email address'}.
      </p>
    {/if}

    <button type="submit" class={styles.send} disabled={!destination || already}>
      {already ? 'Already queued on this channel' : 'Send'}
    </button>
  </form>

  {#each update.deliveries as delivery (delivery.notificationId)}
    <div class={styles.result} data-status={delivery.status}>
      <span>{delivery.channel === 'sms' ? 'SMS' : 'Email'}: {labels[delivery.status]}</span>
      {#if delivery.status === 'failed'}
        <form method="POST" action="?/retryUpdate" use:enhance={keep}>
          <input type="hidden" name="appointmentId" value={update.appointmentId} />
          <input type="hidden" name="eventId" value={update.eventId} />
          <input type="hidden" name="notificationId" value={delivery.notificationId} />
          <button type="submit" class={styles.retry}>Retry</button>
        </form>
      {:else if delivery.status === 'unknown'}
        <span class={styles.note}>
          Check with the provider before contacting the patient again.
        </span>
      {/if}
    </div>
  {/each}
</section>
