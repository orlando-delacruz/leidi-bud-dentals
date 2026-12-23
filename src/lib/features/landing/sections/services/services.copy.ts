// UNCONFIRMED: clinic must verify before deploy (treatment names and descriptions).
const en = {
  eyebrow: 'Services',
  title: 'What do your teeth need?',
  description: 'Choose a treatment to see which teeth it is for.',
  chart: 'Tooth chart.',
  book: 'Book Now',
  treatments: [
    {
      title: 'Checkup, cleaning',
      short: 'Checkup',
      where: 'Every tooth, and your gums',
      text: 'Start here if you are not sure. The dentist examines your teeth and gums and explains what you need, if anything.'
    },
    {
      title: 'Fillings, inlays',
      short: 'Fillings',
      where: 'Decay in the back teeth',
      text: 'A filling, inlay or onlay repairs a decayed or chipped back tooth. Composite, Ceramage or porcelain.'
    },
    {
      title: 'Root canal',
      short: 'Root canal',
      where: 'Inside the tooth',
      text: 'Cleans out the infection inside a tooth so you can keep it. Done on front teeth and premolars.'
    },
    {
      title: 'Crowns, bridges',
      short: 'Crowns',
      where: 'One crown, or a bridge over a gap',
      text: 'A cap for a weak tooth, or a bridge across a gap. Zirconia, E-max, porcelain and Ceramage.'
    },
    {
      title: 'Dentures, repairs',
      short: 'Dentures',
      where: 'Full lower set shown',
      text: 'Replaces one tooth or a full set in acrylic, Vertex or metal frame. Loose or broken pustiso can be repaired too.'
    },
    {
      title: 'Braces, retainers',
      short: 'Braces',
      where: 'Front surface of the teeth',
      text: 'Upper and lower metal braces, one arch only, and clear, fixed or Hawley retainers afterwards.'
    },
    {
      title: 'Veneers',
      short: 'Veneers',
      where: 'Front surface of upper teeth',
      text: 'Closes gaps and reshapes front teeth with composite, Ceramage, E-max or zirconia.'
    },
    {
      title: 'Teeth whitening',
      short: 'Whitening',
      where: 'Teeth that show when you smile',
      text: 'Lifts stains from the teeth that show when you smile.'
    }
  ]
};

const tl: typeof en = {
  eyebrow: 'Serbisyo',
  title: 'Ano ang kailangan ng ngipin mo?',
  description: 'Pumili ng gamutan para makita ang ngipin.',
  chart: 'Tsart ng ngipin.',
  book: 'Mag-book na',
  treatments: [
    {
      title: 'Checkup, linis',
      short: 'Checkup',
      where: 'Bawat ngipin, pati gilagid',
      text: 'Dito magsimula kung hindi sigurado. Susuriin ang ngipin at gilagid mo at sasabihin kung may kailangang gawin.'
    },
    {
      title: 'Pasta, inlay',
      short: 'Pasta',
      where: 'Sira sa mga bagang',
      text: 'Pasta, inlay o onlay para sa sirang bagang. Composite, Ceramage o porselana.'
    },
    {
      title: 'Root canal',
      short: 'Root canal',
      where: 'Sa loob ng ngipin',
      text: 'Nililinis ang impeksiyon sa loob para hindi na bunutin. Para sa ngipin sa harap at premolar.'
    },
    {
      title: 'Crown, bridge',
      short: 'Crown',
      where: 'Isang crown, o bridge sa puwang',
      text: 'Takip sa mahinang ngipin, o bridge sa puwang. Zirconia, E-max, porselana o Ceramage.'
    },
    {
      title: 'Pustiso, repair',
      short: 'Pustiso',
      where: 'Buong pustiso sa ibaba',
      text: 'Isang ngipin o buong set: acrylic, Vertex o metal frame. Inaayos din ang maluwag o sirang pustiso.'
    },
    {
      title: 'Braces, retainer',
      short: 'Braces',
      where: 'Harap ng mga ngipin',
      text: 'Metal braces sa taas at baba, o isa lang. May clear, fixed o Hawley retainer pagkatapos.'
    },
    {
      title: 'Veneer',
      short: 'Veneer',
      where: 'Harap ng mga ngipin sa itaas',
      text: 'Isinasara ang puwang at inaayos ang hugis ng ngipin sa harap. Composite, Ceramage, E-max o zirconia.'
    },
    {
      title: 'Teeth whitening',
      short: 'Whitening',
      where: 'Mga ngiping kita sa ngiti',
      text: 'Tinatanggal ang mantsa sa mga ngiping kita sa ngiti.'
    }
  ]
};

export const copy = { en, tl };
