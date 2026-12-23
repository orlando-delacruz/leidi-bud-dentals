export const en = {
  locale: {
    label: 'Language',
    english: 'English',
    tagalog: 'Tagalog'
  },
  a11y: {
    skipToContent: 'Skip to content'
  },
  home: {
    title: 'Book your next dental visit',
    intro:
      'Choose a branch and service, then request a time. The clinic reviews each request and confirms your appointment.',
    cta: 'Book now',
    branchesTitle: 'Branches',
    servicesTitle: 'Services',
    noBranches: 'Online booking is not open yet. Please contact the clinic.',
    noServices: 'Services are being updated.'
  },
  booking: {
    title: 'Request an appointment',
    intro:
      'Choose a branch, service, date and time. The clinic reviews your request and contacts you to confirm.',
    branch: 'Branch',
    branchPlaceholder: 'Select a branch',
    service: 'Service',
    servicePlaceholder: 'Select a service',
    date: 'Date',
    dateHint: 'Choose a date within the next 60 days.',
    time: 'Available time',
    timePlaceholder: 'Select a time',
    name: 'Full name',
    phone: 'Phone number',
    email: 'Email address',
    contactHint: 'Add at least one phone number or email address so the clinic can reach you.',
    submit: 'Request appointment',
    loading: 'Loading available times…',
    noSlots: 'No open times on this date. Try another day.',
    availabilityError: 'We could not load times. Check your connection and try again.',
    unavailable: 'That time was just taken or the branch closed. Choose another time.',
    operationMismatch:
      'This form was already submitted with different details. Refresh and try again.',
    serverError: 'We could not save your request. Try again.',
    received: 'Request received',
    pending: 'Your request is pending clinic review.',
    reference: 'Reference',
    chooseAnother: 'New request',
    asideTitle: 'What happens next',
    asideStep1: 'Your time is held while the clinic reviews the request.',
    asideStep2: 'The clinic contacts you to confirm.',
    asideStep3: 'Contact the clinic if you need to cancel.'
  },
  form: {
    requiredLabel: 'required',
    summary: 'Check the highlighted fields.',
    required: 'This field is required.',
    invalid: 'Enter a valid value.',
    contact: 'Add a phone number or email address.'
  },
  install: {
    title: 'Install and offline use',
    hint: 'Keep the clinic on your phone.',
    offline: 'Offline',
    ios: 'On iPhone, open Share and choose Add to Home Screen.',
    android: 'On Android, open the browser menu and choose Install app or Add to Home screen.',
    note: 'Clinic pages can reopen offline after an online visit. Booking, changes and messages require a connection.'
  },
  footer: {
    note: 'Request a time and the clinic will confirm it.'
  }
};

export type Dictionary = typeof en;
