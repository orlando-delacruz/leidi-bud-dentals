// DRAFT: clinic must approve this wording, record retention and the privacy contact
// (docs/business-rules/br03-launch.md) before real patient data is entered.
export interface LegalDoc {
  draft: string;
  title: string;
  sections: { heading: string; text: string }[];
}

const enDraft = 'Draft. The clinic has not approved this wording yet.';
const tlDraft = 'Draft. Hindi pa ito aprubado ng klinika.';

export const privacy: { en: LegalDoc; tl: LegalDoc } = {
  en: {
    draft: enDraft,
    title: 'Privacy policy',
    sections: [
      {
        heading: 'What we collect',
        text: 'When you book, we collect your name, your phone number or email address, and the branch, service, date and time you choose. If you ask for another service or have a question, we also keep the message you write.'
      },
      {
        heading: 'Why we collect it',
        text: 'We use it to hold your time, confirm, change or cancel your appointment, and tell you if a branch closes.'
      },
      {
        heading: 'Who can see it',
        text: 'Clinic staff see the details they need for their branch. Services that store our data or send our messages handle it for us. We do not sell it.'
      },
      {
        heading: 'On your device',
        text: 'We save your language choice in a cookie. Public pages may be saved so they open offline. The page fonts load from Google.'
      },
      {
        heading: 'How long we keep it',
        text: 'The clinic has not set this yet.'
      },
      {
        heading: 'Your rights',
        text: 'Under the Data Privacy Act of 2012, you may ask to see, correct or delete your details. Email us to ask.'
      }
    ]
  },
  tl: {
    draft: tlDraft,
    title: 'Privacy policy',
    sections: [
      {
        heading: 'Ano ang kinukuha namin',
        text: 'Kapag nag-book ka, kinukuha namin ang pangalan mo, numero o email, at ang branch, serbisyo, petsa at oras na pinili mo. Kung ibang serbisyo o may tanong ka, itinatago rin namin ang mensahe mo.'
      },
      {
        heading: 'Bakit namin kinukuha',
        text: 'Para ireserba ang oras mo, kumpirmahin, ilipat o ikansela ang appointment, at abisuhan ka kung magsasara ang branch.'
      },
      {
        heading: 'Sino ang nakakakita',
        text: 'Nakikita ng staff ang detalyeng kailangan para sa branch nila. Ang mga serbisyong nag-iimbak ng datos o nagpapadala ng mensahe namin ay humahawak nito para sa amin. Hindi namin ito ibinebenta.'
      },
      {
        heading: 'Sa device mo',
        text: 'Sine-save ang napili mong wika sa cookie. Maaaring i-save ang mga public page para mabuksan offline. Galing sa Google ang font ng page.'
      },
      {
        heading: 'Gaano katagal itinatago',
        text: 'Hindi pa ito naitatakda ng klinika.'
      },
      {
        heading: 'Karapatan mo',
        text: 'Ayon sa Data Privacy Act of 2012, puwede mong hilinging makita, itama o burahin ang detalye mo. Mag-email sa amin.'
      }
    ]
  }
};

export const terms: { en: LegalDoc; tl: LegalDoc } = {
  en: {
    draft: enDraft,
    title: 'Terms and conditions',
    sections: [
      {
        heading: 'Booking requests',
        text: 'An online booking is a request. It is pending until the clinic confirms it. Your time is held while they check it.'
      },
      {
        heading: 'If nobody confirms',
        text: 'A request the clinic has not acted on by its start time expires, and the time is released.'
      },
      {
        heading: 'Your details',
        text: 'Give your real name and a phone number or email address that reaches you.'
      },
      {
        heading: 'Changes and cancellations',
        text: 'Call or message the clinic to cancel or move your appointment.'
      },
      {
        heading: 'When the clinic changes plans',
        text: 'The clinic may cancel or move a visit, for example when a branch closes. They will contact you.'
      },
      {
        heading: 'Information on this site',
        text: 'Treatment descriptions are general. A dentist decides what you need after an examination.'
      }
    ]
  },
  tl: {
    draft: tlDraft,
    title: 'Mga tuntunin',
    sections: [
      {
        heading: 'Booking request',
        text: 'Request pa lang ang online booking. Pending ito hanggang kumpirmahin ng klinika. Nakareserba ang oras habang sinusuri.'
      },
      {
        heading: 'Kung walang kumpirmasyon',
        text: 'Kapag hindi naaksiyunan ang request bago ang oras nito, mag-e-expire ito at mabubuksan ulit ang oras.'
      },
      {
        heading: 'Detalye mo',
        text: 'Ibigay ang totoo mong pangalan at numero o email na makokontak ka.'
      },
      {
        heading: 'Pagbabago at pagkansela',
        text: 'Tumawag o mag-message sa klinika para magkansela o maglipat ng oras.'
      },
      {
        heading: 'Kung may pagbabago ang klinika',
        text: 'Puwedeng ikansela o ilipat ng klinika ang pagbisita, halimbawa kung sarado ang branch. Kokontakin ka nila.'
      },
      {
        heading: 'Impormasyon sa site',
        text: 'Pangkalahatan ang paliwanag sa mga gamutan. Dentista ang magsasabi ng kailangan mo pagkatapos ng checkup.'
      }
    ]
  }
};
