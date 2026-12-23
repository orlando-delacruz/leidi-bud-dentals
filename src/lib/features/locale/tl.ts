import type { Dictionary } from './en.ts';

export const tl: Dictionary = {
  locale: {
    label: 'Wika',
    english: 'English',
    tagalog: 'Tagalog'
  },
  a11y: {
    skipToContent: 'Lumaktaw sa nilalaman'
  },
  home: {
    title: 'I-book ang susunod na pagbisita sa dentista',
    intro:
      'Pumili ng branch at serbisyo, pagkatapos humiling ng oras. Sinusuri ng klinika ang bawat kahilingan at kukumpirmahin ang iyong appointment.',
    cta: 'Mag-book',
    branchesTitle: 'Mga branch',
    servicesTitle: 'Mga serbisyo',
    noBranches: 'Hindi pa bukas ang online booking. Tumawag sa klinika.',
    noServices: 'Ina-update ang mga serbisyo.'
  },
  booking: {
    title: 'Mag-request ng appointment',
    intro: 'Pumili ng branch, serbisyo, petsa at oras. Kokontakin ka ng klinika para kumpirmahin.',
    branch: 'Branch',
    branchPlaceholder: 'Pumili ng branch',
    service: 'Serbisyo',
    servicePlaceholder: 'Pumili ng serbisyo',
    date: 'Petsa',
    dateHint: 'Hanggang 60 araw mula ngayon.',
    time: 'Bakanteng oras',
    timePlaceholder: 'Pumili ng oras',
    name: 'Buong pangalan',
    phone: 'Numero ng telepono',
    email: 'Email address',
    contactHint: 'Maglagay ng numero o email para makontak ka ng klinika.',
    submit: 'Mag-request',
    loading: 'Naglo-load ng mga available na oras…',
    noSlots: 'Walang bukas na oras sa petsang ito. Subukan ang ibang araw.',
    availabilityError: 'Hindi namin ma-load ang mga oras. Suriin ang koneksyon at subukan muli.',
    unavailable: 'Kakakuha lang ng oras na iyon o nagsara ang branch. Pumili ng ibang oras.',
    operationMismatch:
      'Naisumite na ang form na ito na may ibang detalye. I-refresh ang pahina at subukan muli.',
    serverError: 'Hindi na-save ang request mo. Subukan muli.',
    received: 'Natanggap ang request',
    pending: 'Sinusuri pa ng klinika ang request mo.',
    reference: 'Reference',
    chooseAnother: 'Bagong request',
    asideTitle: 'Ano ang susunod',
    asideStep1: 'Nakareserba ang oras mo habang sinusuri ng klinika ang request.',
    asideStep2: 'Kokontakin ka ng klinika para kumpirmahin.',
    asideStep3: 'Tumawag sa klinika kung kailangan mong magkansela.'
  },
  form: {
    requiredLabel: 'kailangan',
    summary: 'Suriin ang mga naka-highlight na field.',
    required: 'Kailangan ang field na ito.',
    invalid: 'Maglagay ng wastong halaga.',
    contact: 'Maglagay ng numero ng telepono o email address.'
  },
  install: {
    title: 'I-install ang app',
    hint: 'Ilagay ang klinika sa phone mo.',
    offline: 'Offline',
    ios: 'Sa iPhone, buksan ang Share at piliin ang Add to Home Screen.',
    android: 'Sa Android, buksan ang browser menu at piliin ang Install app o Add to Home screen.',
    note: 'Maaaring muling buksan offline ang mga page ng klinika pagkatapos ng online na pagbisita. Kailangan ng koneksyon para sa booking, pagbabago at mensahe.'
  },
  footer: {
    note: 'Pumili ng oras at kukumpirmahin ito ng klinika.'
  }
};
