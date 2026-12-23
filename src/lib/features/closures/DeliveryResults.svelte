<script lang="ts">
  import { enhance } from '$app/forms';
  import type { ClosureVisit } from '#lib/server/closures.ts';
  import styles from './DeliveryResults.module.css';

  let { visits, branchId, date }: { visits: ClosureVisit[]; branchId: string; date: string } =
    $props();

  const delivered = $derived(visits.filter((visit) => visit.delivery !== null));

  function label(status: string): string {
    if (status === 'accepted') return 'Accepted';
    if (status === 'delivered') return 'Delivered';
    if (status === 'failed') return 'Failed';
    if (status === 'unknown') return 'Needs verification';
    if (status === 'skipped') return 'Missing contact';
    if (status === 'sending') return 'Sending';
    if (status === 'queued') return 'Queued';
    return status;
  }

  function statusClass(status: string): string {
    if (status === 'accepted' || status === 'delivered') return styles.accepted;
    if (status === 'failed') return styles.failed;
    if (status === 'unknown') return styles.unknown;
    if (status === 'skipped') return styles.skipped;
    return styles.pending;
  }
</script>

{#if delivered.length > 0}
  <section class={styles.results} data-testid="delivery-results" aria-labelledby="delivery-title">
    <header class={styles.header}>
      <h2 id="delivery-title">Delivery results</h2>
      <span class={styles.count}>{delivered.length} selected</span>
    </header>

    <ul class={styles.list}>
      {#each delivered as visit (visit.id)}
        {@const delivery = visit.delivery}
        {#if delivery}
          <li
            class={styles.result}
            data-testid={`delivery-result-${visit.id}`}
            data-status={delivery.status}
          >
            <div class={styles.main}>
              <strong>{visit.patientName}</strong>
              <span class={`${styles.badge} ${statusClass(delivery.status)}`}>
                {label(delivery.status)}
              </span>
              <span class={styles.meta}>
                {delivery.channel.toUpperCase()} ·
                {delivery.status === 'skipped' ? 'not sent' : `attempt ${delivery.attemptCount}`}
              </span>
            </div>

            {#if delivery.status === 'failed'}
              <p class={styles.note}>Known failure. A retry is safe.</p>
              <form method="POST" action="?/retry" use:enhance>
                <input type="hidden" name="notificationId" value={delivery.notificationId} />
                <input type="hidden" name="branchId" value={branchId} />
                <input type="hidden" name="date" value={date} />
                <button
                  type="submit"
                  class={styles.retry}
                  data-testid={`delivery-retry-${visit.id}`}
                >
                  Retry
                </button>
              </form>
            {:else if delivery.status === 'unknown'}
              <p class={styles.note}>
                The provider may have accepted this message. Verify before retrying.
              </p>
            {:else if delivery.status === 'skipped'}
              <p class={styles.note}>
                No {delivery.channel === 'sms' ? 'phone number' : 'email address'} is available for this
                channel.
              </p>
            {/if}
          </li>
        {/if}
      {/each}
    </ul>
  </section>
{/if}
