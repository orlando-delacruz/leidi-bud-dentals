// UNCONFIRMED: the clinic must approve this wording before real messages are sent.
export type UpdateKind = 'confirmed' | 'declined' | 'cancelled' | 'rescheduled' | 'reopened';
export type MessageLocale = 'en' | 'tl';

export interface UpdateDetails {
  kind: UpdateKind;
  /** A moved request that staff have not confirmed yet. */
  pending: boolean;
  branchName: string;
  startsAt: string;
  timeZone: string;
}

export function updateMessage(details: UpdateDetails, locale: MessageLocale): string {
  const when = new Intl.DateTimeFormat(locale === 'tl' ? 'fil-PH' : 'en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: details.timeZone
  }).format(new Date(details.startsAt));
  const branch = details.branchName;

  const messages: Record<UpdateKind, Record<MessageLocale, string>> = {
    confirmed: {
      en: `your visit at ${branch} on ${when} is confirmed.`,
      tl: `kumpirmado na ang iyong appointment sa ${branch} sa ${when}.`
    },
    declined: {
      en: `we cannot accept your request for ${when} at ${branch}. Please contact us to choose another time.`,
      tl: `hindi namin matatanggap ang request mo para sa ${when} sa ${branch}. Makipag-ugnayan sa amin para pumili ng ibang oras.`
    },
    cancelled: {
      en: `your visit on ${when} at ${branch} has been cancelled. Please contact us to book another time.`,
      tl: `kanselado na ang appointment mo sa ${when} sa ${branch}. Makipag-ugnayan sa amin para mag-book ng ibang oras.`
    },
    rescheduled: details.pending
      ? {
          en: `your request is now for ${when} at ${branch}. We will contact you to confirm it.`,
          tl: `ang request mo ay para na sa ${when} sa ${branch}. Kokontakin ka namin para kumpirmahin.`
        }
      : {
          en: `your visit has moved to ${when} at ${branch}.`,
          tl: `inilipat ang appointment mo sa ${when} sa ${branch}.`
        },
    reopened: {
      en: `${branch} is open again. Your visit on ${when} stays as booked.`,
      tl: `bukas na ulit ang ${branch}. Tuloy ang appointment mo sa ${when}.`
    }
  };

  return `Leidi Bud Dentals: ${messages[details.kind][locale]}`;
}
