<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import ClosureMonth from '#lib/features/closures/ClosureMonth.svelte';
  import { formatDate, formatTime } from '#lib/features/calendar/format.ts';
  import DeliveryResults from '#lib/features/closures/DeliveryResults.svelte';
  import PatientUpdateForm from '#lib/features/messages/PatientUpdateForm.svelte';
  import styles from '#lib/features/closures/Closure.module.css';

  let { data, form }: PageProps = $props();

  let filterBranch = $state(untrack(() => data.selectedBranch?.id ?? ''));
  let filterDate = $state(untrack(() => data.date));
  let selectedIds = $state<string[]>(untrack(() => data.visits.map((visit) => visit.id)));
  let channel = $state<'sms' | 'email'>('sms');
  let locale = $state<'en' | 'tl'>('en');
  let lastBranchId = untrack(() => data.selectedBranch?.id ?? '');
  let lastDate = untrack(() => data.date);
  let lastVisitsKey = untrack(() => visitKey(data.visits));

  $effect(() => {
    const branchId = data.selectedBranch?.id ?? '';

    if (branchId !== lastBranchId) {
      lastBranchId = branchId;
      filterBranch = branchId;
    }

    if (data.date !== lastDate) {
      lastDate = data.date;
      filterDate = data.date;
    }
  });

  $effect(() => {
    const key = visitKey(data.visits);
    if (key === lastVisitsKey) return;

    lastVisitsKey = key;
    selectedIds = data.visits.map((visit) => visit.id);
  });

  const selectedVisits = $derived(data.visits.filter((visit) => selectedIds.includes(visit.id)));
  const savedMessage = $derived(
    data.saved === 'closed'
      ? 'Closure saved. New bookings are blocked for this date.'
      : data.saved === 'reopened'
        ? 'Date reopened. Unsent closure messages were stopped.'
        : data.saved === 'sent'
          ? 'Messages sent. Review each delivery result below.'
          : data.saved === 'retried'
            ? 'Retry sent. Review the updated delivery result.'
            : data.saved === 'messenger'
              ? 'Messenger follow-up recorded.'
              : data.saved === 'update'
                ? 'Update queued. Review its result below.'
                : null
  );
  const formError = $derived(form && 'formError' in form ? form.formError : null);
  const formErrorText = $derived(
    formError === 'access_denied'
      ? 'You do not have access to this branch.'
      : formError === 'past_date'
        ? 'Choose today or a future date.'
        : formError === 'already_closed'
          ? 'This date is already closed.'
          : formError === 'not_found'
            ? 'That closure no longer exists.'
            : formError === 'invalid'
              ? 'Choose a valid branch and date.'
              : formError === 'sign_in_required'
                ? 'Sign in again to continue.'
                : formError === 'unknown_outcome'
                  ? 'This send has an uncertain outcome. Verify it before retrying.'
                  : formError === 'not_retryable'
                    ? 'This delivery cannot be retried safely.'
                    : formError === 'invalid_selection'
                      ? 'Choose at least one recipient and a valid channel.'
                      : formError
                        ? 'The closure change could not be saved. Try again.'
                        : null
  );
  const previewText = $derived(
    selectedVisits.length === 0
      ? ''
      : locale === 'en'
        ? `Leidi Bud Dentals: ${data.selectedBranch?.name ?? 'The clinic'} will be closed on ${data.date}. We will contact you about your visit.`
        : `Leidi Bud Dental: sarado ang ${data.selectedBranch?.name ?? 'ang clinic'} sa ${data.date}. Makikipag-ugnayan kami tungkol sa iyong appointment.`
  );

  function visitKey(visits: typeof data.visits): string {
    return visits.map((visit) => visit.id).join(',');
  }

  function toggleVisit(id: string, checked: boolean): void {
    selectedIds = checked
      ? [...selectedIds.filter((selected) => selected !== id), id]
      : selectedIds.filter((selected) => selected !== id);
  }

  const timeZone = $derived(data.selectedBranch?.timeZone ?? 'Asia/Manila');
  // "Close this date" acts on the branch and date in the fields above.
  const targetName = $derived(
    data.branches.find((branch) => branch.id === filterBranch)?.name ?? ''
  );
  const loaded = $derived(filterBranch === data.selectedBranch?.id && filterDate === data.date);
  const longDate = (date: string) =>
    date ? formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' }) : '';

  function statusClass(status: string): string {
    if (status === 'pending') return styles.pending;
    if (status === 'confirmed') return styles.confirmed;
    return styles.other;
  }

  function contactLine(visit: (typeof data.visits)[number]): string {
    return visit.patientPhone ?? visit.patientEmail ?? 'No contact details';
  }
</script>

<svelte:head>
  <title>Closures · Leidi Bud Dentals</title>
</svelte:head>

<div class={styles.page}>
  <header class={styles.pageHeader}>
    <div>
      <h1>Closures</h1>
      <p>Close a date and follow up with patients.</p>
    </div>
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      Closures are unavailable. Check the server environment.
    </div>
  {:else}
    <form method="GET" class={styles.filters}>
      <div class={styles.field}>
        <label class={styles.label} for="closures-branch">Branch</label>
        <select
          id="closures-branch"
          data-testid="closures-branch"
          class={styles.select}
          bind:value={filterBranch}
        >
          {#each data.branches as branch (branch.id)}
            <option value={branch.id}>{branch.name}</option>
          {/each}
        </select>
        <input type="hidden" name="branch" value={filterBranch} />
      </div>

      <div class={styles.field}>
        <label class={styles.label} for="closures-date">Date</label>
        <input
          id="closures-date"
          data-testid="closures-date"
          type="date"
          class={styles.control}
          bind:value={filterDate}
          required
        />
        <input type="hidden" name="date" value={filterDate} />
      </div>

      <button type="submit" class={styles.smallButton} data-testid="closures-load">
        Open day
      </button>
    </form>

    {#if savedMessage}
      <div
        class={styles.success}
        role="status"
        data-testid={data.saved === 'reopened' ? 'closures-reopened' : 'closures-saved'}
      >
        {savedMessage}
      </div>
    {/if}

    {#if formErrorText}
      <div class={styles.summary} role="alert">{formErrorText}</div>
    {/if}

    {#if data.selectedBranch}
      <div class={styles.layout}>
        <div class={styles.column}>
          <ClosureMonth
            branchId={data.selectedBranch.id}
            date={data.date}
            today={data.today}
            openWeekdays={data.openWeekdays}
            openDates={data.openDates}
            closedDates={data.closedDates}
          />

          <section
            class="{styles.statusCard} {data.closureId && loaded ? styles.isClosed : ''}"
            aria-labelledby="closure-day-title"
          >
            <div>
              <h2 id="closure-day-title">{targetName}</h2>
              <p class={styles.muted}>{longDate(filterDate)}</p>
              {#if !loaded}
                <p class={styles.muted}>Press Open day to see its visits first.</p>
              {:else if data.closureId}
                <p>New bookings are blocked for this date.</p>
              {/if}
            </div>

            <div class={styles.statusActions}>
              {#if data.closureId}
                <span class={`${styles.badge} ${styles.closed}`}>Closed</span>

                {#if data.isOwner}
                  <form method="POST" action="?/reopen" use:enhance>
                    <input type="hidden" name="operationKey" value={data.reopenKey} />
                    <input type="hidden" name="closureId" value={data.closureId} />
                    <input type="hidden" name="branchId" value={filterBranch} />
                    <input type="hidden" name="date" value={filterDate} />
                    <button type="submit" class={styles.dangerButton} data-testid="closures-reopen">
                      Reopen date
                    </button>
                  </form>
                {:else}
                  <span class={styles.muted}>Only the owner can reopen this date.</span>
                {/if}
              {:else}
                <span class={`${styles.badge} ${styles.open}`}>Open</span>

                <form method="POST" action="?/save" use:enhance>
                  <input type="hidden" name="operationKey" value={data.saveKey} />
                  <input type="hidden" name="branchId" value={filterBranch} />
                  <input type="hidden" name="date" value={filterDate} />
                  <button type="submit" class={styles.submit} data-testid="closures-save">
                    Close this date
                  </button>
                </form>
              {/if}
            </div>
          </section>
        </div>

        <div class={styles.column}>
          <section class={styles.visitsCard} aria-labelledby="closure-visits-title">
            <header class={styles.sectionHeader}>
              <h2 id="closure-visits-title">
                {data.closureId ? 'Affected visits' : 'Visits on this day'}
              </h2>
              <span class={styles.count} data-testid="closures-affected-count">
                {data.visits.length} affected visits
              </span>
            </header>

            {#if data.visits.length === 0}
              <p class={styles.empty}>No pending or confirmed visits are affected.</p>
            {:else}
              <div class={styles.visits} data-testid="closures-affected-list">
                {#each data.visits as visit (visit.id)}
                  <article class={styles.visit}>
                    <label class={styles.check}>
                      <input
                        type="checkbox"
                        name="appointmentId"
                        value={visit.id}
                        form="closure-send-form"
                        data-testid={`closure-recipient-${visit.id}`}
                        checked={selectedIds.includes(visit.id)}
                        onchange={(event) => toggleVisit(visit.id, event.currentTarget.checked)}
                      />
                      <span class="sr-only">Include {visit.patientName}</span>
                    </label>

                    <div class={styles.visitDetails}>
                      <div class={styles.visitTitle}>
                        <strong>{visit.patientName}</strong>
                        <span class={`${styles.status} ${statusClass(visit.status)}`}>
                          {visit.status}
                        </span>
                      </div>
                      <p>
                        <span class={styles.time}>{formatTime(visit.startsAt, timeZone)}</span>,
                        {visit.serviceNameEn}
                      </p>
                      <p class={styles.muted}>{visit.source} · {contactLine(visit)}</p>
                      {#if visit.messengerRecordedAt}
                        <p class={styles.messenger} data-testid={`messenger-recorded-${visit.id}`}>
                          Messenger follow-up recorded
                        </p>
                      {:else if data.closureId}
                        <form method="POST" action="?/recordMessenger" use:enhance>
                          <input
                            type="hidden"
                            name="operationKey"
                            value={data.messengerKeys[visit.id] ?? ''}
                          />
                          <input type="hidden" name="closureId" value={data.closureId} />
                          <input type="hidden" name="appointmentId" value={visit.id} />
                          <input type="hidden" name="branchId" value={filterBranch} />
                          <input type="hidden" name="date" value={filterDate} />
                          <button
                            type="submit"
                            class={styles.messengerButton}
                            data-testid={`messenger-record-${visit.id}`}
                          >
                            Record Messenger follow-up
                          </button>
                        </form>
                      {/if}
                    </div>
                  </article>
                {/each}
              </div>
            {/if}
          </section>

          {#if data.visits.length > 0}
            <section class={styles.reviewCard} aria-labelledby="closure-preview-title">
              <h2 id="closure-preview-title">Tell patients</h2>
              <p class={styles.muted}>
                {selectedVisits.length} of {data.visits.length} visits selected.
              </p>

              <div class={styles.reviewGrid}>
                <fieldset class={styles.choiceGroup}>
                  <legend class={styles.label}>Channel</legend>
                  <label class={styles.choice}>
                    <input
                      type="radio"
                      name="channel"
                      value="sms"
                      form="closure-send-form"
                      data-testid="closures-channel-sms"
                      bind:group={channel}
                    />
                    SMS
                  </label>
                  <label class={styles.choice}>
                    <input
                      type="radio"
                      name="channel"
                      value="email"
                      form="closure-send-form"
                      data-testid="closures-channel-email"
                      bind:group={channel}
                    />
                    Email
                  </label>
                </fieldset>

                <fieldset class={styles.choiceGroup}>
                  <legend class={styles.label}>Language</legend>
                  <label class={styles.choice}>
                    <input
                      type="radio"
                      name="locale"
                      value="en"
                      form="closure-send-form"
                      data-testid="closures-locale-en"
                      bind:group={locale}
                    />
                    English
                  </label>
                  <label class={styles.choice}>
                    <input
                      type="radio"
                      name="locale"
                      value="tl"
                      form="closure-send-form"
                      data-testid="closures-locale-tl"
                      bind:group={locale}
                    />
                    Tagalog
                  </label>
                </fieldset>
              </div>

              {#if selectedVisits.length > 0}
                <div class={styles.preview} data-testid="closures-preview-text">
                  <p>{previewText}</p>
                </div>
              {/if}

              {#if !data.closureId}
                <p class={styles.muted}>Close the date first to send this message.</p>
              {:else}
                <form
                  id="closure-send-form"
                  method="POST"
                  action="?/send"
                  use:enhance
                  class={styles.sendForm}
                >
                  <input type="hidden" name="branchId" value={filterBranch} />
                  <input type="hidden" name="date" value={filterDate} />
                  <input type="hidden" name="closureId" value={data.closureId} />
                  <button
                    type="submit"
                    class={styles.submit}
                    data-testid="closures-send"
                    disabled={selectedVisits.length === 0}
                  >
                    Send {channel === 'sms' ? 'SMS' : 'email'} to {selectedVisits.length}
                  </button>
                </form>
              {/if}
            </section>
          {/if}

          <DeliveryResults visits={data.visits} branchId={filterBranch} date={filterDate} />

          {#if Object.keys(data.reopening).length > 0}
            <section class={styles.reviewCard} aria-labelledby="reopening-title">
              <h2 id="reopening-title">Tell patients the date is open again</h2>
              <p class={styles.muted}>Only patients already told about the closure are listed.</p>
              {#each data.visits as visit (visit.id)}
                {@const update = data.reopening[visit.id]}
                {#if update}
                  <div>
                    <strong>{visit.patientName}</strong>
                    <PatientUpdateForm
                      {update}
                      patientName={visit.patientName}
                      pending={visit.status === 'pending'}
                      branchName={data.selectedBranch?.name ?? 'The clinic'}
                      startsAt={visit.startsAt}
                      {timeZone}
                      phone={visit.patientPhone}
                      email={visit.patientEmail}
                    />
                  </div>
                {/if}
              {/each}
            </section>
          {/if}
        </div>
      </div>
    {:else}
      <p class={styles.empty}>No branch is assigned to this account.</p>
    {/if}
  {/if}
</div>
