<script lang="ts">
  import { getContext, tick, untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { MediaQuery } from 'svelte/reactivity';
  import type { PageProps } from './$types';
  import Field from '#lib/components/Field.svelte';
  import styles from '#lib/features/booking/Booking.module.css';
  import { copy } from '#lib/features/booking/booking.copy.ts';
  import BranchChoice from '#lib/features/booking/BranchChoice.svelte';
  import BookingSteps from '#lib/features/booking/BookingSteps.svelte';
  import { formatDate, todayIn } from '#lib/features/booking/dates.ts';
  import { bookingDays } from '#lib/features/booking/days.ts';
  import ScheduleChoice from '#lib/features/booking/ScheduleChoice.svelte';
  import TreatmentChoice from '#lib/features/booking/TreatmentChoice.svelte';
  import VisitSummary from '#lib/features/booking/VisitSummary.svelte';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import { formatPrice } from '#lib/features/clinic/format.ts';
  import crown from '#lib/features/landing/assets/crown.webp';
  import Icon from '#lib/features/landing/shared/components/Icon.svelte';
  import LandingFooter from '#lib/features/landing/sections/footer/LandingFooter.svelte';
  import HeroHeader from '#lib/features/landing/sections/hero/HeroHeader.svelte';
  import landing from '#lib/features/landing/shared/styles/landing.module.css';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';

  let { data, form }: PageProps = $props();
  const { locale, t } = getContext<LocaleContext>(LOCALE_CONTEXT);
  const contact = useContact();
  const c = $derived(copy[$locale]);

  type Issues = Record<string, 'required' | 'invalid'>;

  const initial = untrack(() => {
    const values = form && 'values' in form ? form.values : null;

    return {
      branch: values?.branch || data.initialBranch,
      service: values?.service ?? '',
      date: values?.date ?? '',
      time: values?.time ?? '',
      name: values?.name ?? '',
      phone: values?.phone ?? '',
      email: values?.email ?? '',
      note: values?.note ?? '',
      operationKey: data.operationKey,
      slots: form && 'slots' in form ? (form.slots ?? []) : []
    };
  });

  let selectedBranch = $state(initial.branch);
  let selectedService = $state(initial.service);
  let selectedDate = $state(initial.date);
  let selectedTime = $state(initial.time);
  let patientName = $state(initial.name);
  let patientPhone = $state(initial.phone);
  let patientEmail = $state(initial.email);
  let patientNote = $state(initial.note);
  let operationKey = $state(initial.operationKey);
  let slots = $state<string[]>(initial.slots);
  let loadingSlots = $state(false);
  let availabilityError = $state(false);
  let tried = $state(false);
  let summaryEl = $state<HTMLDivElement>();
  let treatmentList = $state<ReturnType<typeof TreatmentChoice>>();

  // Phones answer one question per screen. Keyboard users move on with the Next button.
  const phone = new MediaQuery('max-width: 899.98px', false);
  const steps = ['where', 'what', 'when', 'reach', 'check'] as const;
  let byKeyboard = false;
  let nextTried = $state(false);

  const issues: Issues = $derived(
    form && 'fields' in form && form.fields ? (form.fields as Issues) : {}
  );
  const errorCode = $derived(form && 'code' in form ? form.code : null);
  const isSuccess = $derived(Boolean(form && 'success' in form && form.success));
  const appointmentId = $derived(form && 'appointmentId' in form ? form.appointmentId : null);
  const hasErrors = $derived(Object.keys(issues).length > 0);

  const branch = $derived(data.branches.find((item) => item.id === selectedBranch));
  const branchServices = $derived(
    data.offerings.filter((offering) => offering.branchId === selectedBranch)
  );
  // Before a branch is picked, list what any branch offers so step 2 is never empty.
  const treatments = $derived(
    branch
      ? branchServices
      : [...new Map(data.offerings.map((item) => [item.serviceId, item])).values()]
  );
  const service = $derived(treatments.find((item) => item.serviceId === selectedService));
  const timeZone = $derived(branch?.timeZone ?? 'Asia/Manila');
  const days = $derived(
    branch
      ? bookingDays(
          todayIn(timeZone),
          branch.hours.map((entry) => entry.weekday),
          branch.oneDayDates
        )
      : []
  );

  $effect(() => {
    if (!form || !('values' in form) || !form.values) return;

    selectedBranch = form.values.branch;
    selectedService = form.values.service;
    selectedDate = form.values.date;
    selectedTime = form.values.time;
    patientName = form.values.name;
    patientPhone = form.values.phone;
    patientEmail = form.values.email;
    patientNote = form.values.note;

    if ('slots' in form && form.slots) {
      slots = form.slots;
    }
  });

  $effect(() => {
    if (hasErrors && summaryEl) {
      summaryEl.focus();
    }
  });

  $effect(() => {
    const branchId = selectedBranch;
    const serviceId = selectedService;
    const date = selectedDate;

    if (!branchId || !serviceId || !date) {
      slots = [];
      loadingSlots = false;
      availabilityError = false;
      return;
    }

    let cancelled = false;
    loadingSlots = true;
    availabilityError = false;

    const params = new URLSearchParams({ branch: branchId, service: serviceId, date });

    fetch(`/api/availability?${params}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('availability');
        const body = (await response.json()) as { slots?: string[] };
        if (!cancelled) {
          slots = Array.isArray(body.slots) ? body.slots : [];
        }
      })
      .catch(() => {
        if (!cancelled) {
          slots = [];
          availabilityError = true;
        }
      })
      .finally(() => {
        if (!cancelled) loadingSlots = false;
      });

    return () => {
      cancelled = true;
    };
  });

  function rotateKey(): void {
    operationKey = crypto.randomUUID();
  }

  async function goTo(id: string, block: 'start' | 'end' = 'start'): Promise<void> {
    await tick();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block });
  }

  // Moves on by itself only the first time a step is answered, never when an answer changes.
  const answered: string[] = [];
  function next(step: string, id: string, block?: 'start' | 'end'): void {
    if (answered.includes(step)) return;
    answered.push(step);
    void goTo(id, block);
  }

  function advance(step: number): void {
    if (phone.current && !byKeyboard) showStep(step);
  }

  function pickBranch(id: string): void {
    if (id === selectedBranch) return advance(1);

    selectedBranch = id;
    selectedDate = '';
    selectedTime = '';
    if (!data.offerings.some((o) => o.branchId === id && o.serviceId === selectedService)) {
      selectedService = '';
    }
    rotateKey();
    if (phone.current) advance(1);
    else next('branch', selectedService ? 'step-when' : 'step-what');
  }

  function pickService(id: string): void {
    const needsNote = treatments.find((item) => item.serviceId === id)?.requiresNote;
    if (phone.current && !needsNote && !byKeyboard) {
      treatmentList?.close();
    }
    if (id === selectedService) return needsNote ? undefined : advance(2);

    selectedService = id;
    selectedTime = '';
    rotateKey();
    if (!branch || needsNote) return;
    if (phone.current) advance(2);
    else next('service', 'step-when');
  }

  function pickDate(date: string): void {
    selectedDate = date;
    selectedTime = '';
    rotateKey();
    // The times appear once they load, so wait for them before moving.
    if (!phone.current) next('date', 'step-when', 'end');
  }

  function pickTime(time: string): void {
    selectedTime = time;
    rotateKey();
    if (!phone.current) next('time', 'step-reach');
  }

  const missing = $derived(
    [
      !branch && { text: c.needBranch, step: 'step-where' },
      !service && { text: c.needTreatment, step: 'step-what' },
      service?.requiresNote && !patientNote.trim() && { text: c.needNote, step: 'step-what' },
      !selectedDate && { text: c.needDay, step: 'step-when' },
      selectedDate && !selectedTime && { text: c.needTime, step: 'step-when' },
      !patientName.trim() && { text: c.needName, step: 'step-reach' },
      !patientPhone.trim() && !patientEmail.trim() && { text: c.needContact, step: 'step-reach' }
    ].filter((item) => !!item)
  );

  // The furthest step the answers so far allow.
  const reach = $derived.by(() => {
    const done = [
      !!branch,
      !!service && (!service.requiresNote || !!patientNote.trim()),
      !!selectedDate && !!selectedTime,
      !!patientName.trim() && !!(patientPhone.trim() || patientEmail.trim())
    ];
    const open = done.indexOf(false);
    return open === -1 ? 4 : open;
  });
  const step = $derived(
    Math.min(Math.max(steps.indexOf((page.state.bookingStep ?? 'where') as 'where'), 0), reach)
  );
  const stepMissing = $derived(missing.filter((item) => item.step === `step-${steps[step]}`));
  const hasAnswer = $derived(
    [!!selectedBranch, !!selectedService, !!selectedTime, true, false][step]
  );

  // A history entry per step, so the phone's back button goes to the previous question.
  function showStep(to: number, replace = false): void {
    nextTried = false;
    treatmentList?.close();
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- same page, new state
    void goto(page.url.href, { state: { bookingStep: steps[to]! }, shallow: true, replace });
  }

  function goNext(): void {
    if (stepMissing.length) {
      nextTried = true;
      return;
    }
    // After changing an answer, return straight to the check.
    showStep(reach === 4 && step < 3 ? 4 : step + 1);
  }

  let shownStep: number | undefined;
  $effect(() => {
    const current = step;
    if (shownStep !== undefined && shownStep !== current && phone.current) {
      window.scrollTo(0, 0);
      document
        .querySelector<HTMLElement>(current === 4 ? '#visit-title' : `#step-${steps[current]} h2`)
        ?.focus({ preventScroll: true });
    }
    shownStep = current;
  });

  const slotStatus = $derived.by(() => {
    if (!branch) return c.chooseBranchFirst;
    if (!branch.hours.length && !branch.oneDayDates.length) return c.noHours;
    if (!selectedDate) return '';
    if (!service) return c.chooseTreatmentFirst;
    if (loadingSlots) return $t.booking.loading;
    if (availabilityError) return $t.booking.availabilityError;
    return slots.length ? '' : $t.booking.noSlots;
  });

  const summary = $derived.by(() => {
    const date = selectedDate
      ? formatDate(selectedDate, $locale, { weekday: 'long', month: 'long', day: 'numeric' })
      : '';
    const time = selectedTime
      ? new Intl.DateTimeFormat($locale === 'tl' ? 'fil-PH' : 'en-PH', {
          hour: 'numeric',
          minute: '2-digit',
          timeZone
        }).format(new Date(selectedTime))
      : '';
    const name = service ? ($locale === 'tl' ? service.nameTl : service.nameEn) : '';
    const note = service?.requiresNote ? patientNote.trim() : '';

    const change = (to: number) =>
      isSuccess ? undefined : { label: c.edit, run: () => showStep(to) };
    const contactLine = [patientName, patientPhone, patientEmail]
      .filter((v) => v.trim())
      .join(', ');

    return [
      { label: $t.booking.branch, value: branch?.name ?? '', empty: c.notChosen, edit: change(0) },
      {
        label: c.treatment,
        value: note ? `${name}: ${note}` : name,
        empty: c.notChosen,
        edit: change(1)
      },
      {
        label: c.price,
        value: service ? formatPrice(service.priceMin, service.priceMax, $locale) : '',
        empty: c.priceEmpty
      },
      {
        label: c.dayTime,
        value: [date, time].filter(Boolean).join(', '),
        empty: c.notChosen,
        edit: change(2)
      },
      { label: c.contact, value: contactLine, empty: c.notChosen, phoneOnly: true, edit: change(3) }
    ];
  });

  function errorFor(field: string): string | undefined {
    const issue = issues[field];
    if (!issue) return undefined;
    return issue === 'required' ? $t.form.required : $t.form.invalid;
  }
</script>

<svelte:head>
  <title>{c.title} · Leidi Bud Dentals</title>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Figtree:wght@400;500;600&family=Poppins:wght@600&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<svelte:window onkeydown={() => (byKeyboard = true)} onpointerdown={() => (byKeyboard = false)} />

<div class="{landing.root} {styles.page}">
  <div class={styles.wide}><HeroHeader /></div>
  <BookingSteps
    {c}
    {step}
    {reach}
    sent={isSuccess}
    onstep={(to) => showStep(to)}
    onback={() => history.back()}
  />
  <main id="main-content" class={styles.root} data-step={isSuccess ? 'sent' : steps[step]}>
    <section class={styles.band}>
      <div class={styles.wrap}>
        <h1>{c.title}</h1>
        <p>{c.intro}</p>
        {#if contact.messengerUrl}
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external chat -->
          <a class={styles.message} href={contact.messengerUrl} rel="external">
            <Icon name="msg" size={20} />{c.message}
          </a>
        {/if}
      </div>
    </section>

    {#if isSuccess}
      <section class="{styles.wrap} {styles.confirmation}" aria-live="polite">
        <img class={styles.crown} src={crown} alt="" />
        <h2>{c.sent}</h2>
        <p>{c.held}</p>
        <p class={styles.pending} data-testid="booking-status">{$t.booking.pending}</p>
        {#if appointmentId}
          <p data-testid="booking-reference">
            {$t.booking.reference}: <code>{appointmentId}</code>
          </p>
        {/if}
        <div class={styles.sheet}><VisitSummary lines={summary} /></div>
        <p>{c.change}</p>
        <a class={styles.message} href={resolve('/(public)/book')} data-sveltekit-reload>
          <Icon name="plus" size={20} />{c.again}
        </a>
      </section>
    {:else if !data.branches.length}
      <p class="{styles.wrap} {styles.confirmation}">{$t.home.noBranches}</p>
    {:else}
      <form
        method="POST"
        action="?/request"
        class="{styles.wrap} {styles.grid}"
        novalidate
        use:enhance={({ cancel }) => {
          tried = true;
          if (missing.length) {
            cancel();
            if (!phone.current) void goTo(missing[0]!.step);
            else if (step === 3) nextTried = true;
            else goNext();
            return;
          }
          return async ({ result, update }) => {
            await update({ reset: false });
            if (result.type === 'success') {
              window.scrollTo(0, 0);
              void goTo('main-content');
            } else if (phone.current && result.type === 'failure') {
              // Open the question that needs a new answer.
              const code = result.data?.code;
              if (code === 'unavailable') showStep(2, true);
              else if (code === 'invalid_input') showStep(3, true);
            }
          };
        }}
      >
        <input type="hidden" name="operationKey" value={operationKey} />
        <input type="hidden" name="branch" value={selectedBranch} />
        <input type="hidden" name="service" value={selectedService} />
        <input type="hidden" name="date" value={selectedDate} />
        <input type="hidden" name="time" value={selectedTime} />

        <div class={styles.steps}>
          {#if hasErrors}
            <div class={styles.summary} role="alert" tabindex="-1" bind:this={summaryEl}>
              {$t.form.summary}
            </div>
          {/if}
          {#if errorCode === 'unavailable'}
            <p class={styles.banner} role="status">{$t.booking.unavailable}</p>
          {:else if errorCode === 'operation_mismatch'}
            <p class={styles.banner} role="status">{$t.booking.operationMismatch}</p>
          {:else if errorCode === 'server_error'}
            <p class={styles.banner} role="status">{$t.booking.serverError}</p>
          {/if}

          <section id="step-where">
            <h2 tabindex="-1">
              <span class={styles.wide}>{c.where}</span><span class={styles.narrow}>
                {c.whereQ}
              </span>
            </h2>
            <BranchChoice branches={data.branches} selected={selectedBranch} onpick={pickBranch} />
          </section>

          <section id="step-what">
            <h2 tabindex="-1">
              <span class={styles.wide}>{c.what}</span><span class={styles.narrow}>{c.whatQ}</span>
            </h2>
            <p class={styles.hint}>{c.whatHint}</p>
            <TreatmentChoice
              bind:this={treatmentList}
              groups={data.groups}
              offerings={treatments}
              selected={selectedService}
              note={patientNote}
              noteError={errorFor('note')}
              locale={$locale}
              {c}
              onpick={pickService}
              ondone={() => {
                if (service?.requiresNote && patientNote.trim()) showStep(2);
              }}
              onnote={(value) => {
                patientNote = value;
                rotateKey();
              }}
            />
          </section>

          <section id="step-when">
            <h2 tabindex="-1">
              <span class={styles.wide}>{c.when}</span><span class={styles.narrow}>{c.whenQ}</span>
            </h2>
            <ScheduleChoice
              days={branch?.hours.length || branch?.oneDayDates.length ? days : []}
              date={selectedDate}
              slots={loadingSlots ? [] : slots}
              time={selectedTime}
              {timeZone}
              locale={$locale}
              {c}
              status={slotStatus}
              onday={pickDate}
              ontime={pickTime}
            />
          </section>

          <section id="step-reach">
            <h2 tabindex="-1">
              <span class={styles.wide}>{c.reach}</span><span class={styles.narrow}>
                {c.reachQ}
              </span>
            </h2>
            <p class={styles.hint}>{$t.booking.contactHint}</p>
            <div class={styles.contacts}>
              <Field
                id="booking-name"
                name="name"
                label={$t.booking.name}
                required
                requiredLabel={$t.form.requiredLabel}
                bind:value={patientName}
                oninput={rotateKey}
                autocomplete="name"
                data-testid="booking-name"
                error={errorFor('name')}
              />
              <Field
                id="booking-phone"
                name="phone"
                type="tel"
                label={$t.booking.phone}
                bind:value={patientPhone}
                oninput={rotateKey}
                autocomplete="tel"
                inputmode="tel"
                data-testid="booking-phone"
                error={errorFor('phone')}
              />
              <Field
                id="booking-email"
                name="email"
                type="email"
                label={$t.booking.email}
                bind:value={patientEmail}
                oninput={rotateKey}
                autocomplete="email"
                data-testid="booking-email"
                error={errorFor('email')}
              />
            </div>
            {#if issues.contact}
              <p class={styles.error} role="alert">{$t.form.contact}</p>
            {/if}
          </section>
        </div>

        <aside class={styles.visit} aria-labelledby="visit-title">
          <img class={styles.crown} src={crown} alt="" />
          <svg viewBox="0 0 360 54" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 54C0 14 44 0 92 0c40 0 62 20 88 20S228 0 268 0c48 0 92 14 92 54z" />
          </svg>
          <div class={styles.card}>
            <h2 id="visit-title" tabindex="-1">{c.cardTitle}</h2>
            <VisitSummary lines={summary} />
            <div class={styles.submit}>
              <button type="submit" class={styles.send} data-testid="booking-submit">
                <Icon name="send" size={22} />{c.send}
              </button>
              <p class={tried && missing.length ? styles.error : styles.hint} role="status">
                {tried && missing.length
                  ? `${c.stillNeeded} ${missing.map((item) => item.text).join(', ')}.`
                  : c.noPay}
              </p>
            </div>
          </div>
        </aside>

        {#if step < 4}
          <nav class={styles.legal}>
            {#if step === 0 || step === 3}
              <a href={resolve('/(public)/privacy')}><Icon name="shield" size={19} />{c.privacy}</a>
              <a href={resolve('/(public)/terms')}><Icon name="doc" size={19} />{c.terms}</a>
            {/if}
          </nav>
          {#if hasAnswer}
            <div class={styles.nextBar}>
              {#if nextTried && stepMissing.length}
                <p class={styles.error} role="status">
                  {c.stillNeeded}
                  {stepMissing.map((item) => item.text).join(', ')}.
                </p>
              {:else if step === 2}
                <p><strong>{summary[3]!.value}</strong></p>
              {/if}
              <button type="button" class={styles.send} data-testid="booking-next" onclick={goNext}>
                {c.next}<Icon name="right" size={22} stroke={2} />
              </button>
            </div>
          {/if}
        {/if}
      </form>
    {/if}
  </main>
  <div class={styles.wide}><LandingFooter branches={data.branches} banner={false} /></div>
</div>
