/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The sample words and pictures of the website blocks, as plain data. The blocks (journal.tsx) show them when a template leaves a setting out, and the
 * template maker (server/themeMaker.ts) starts from them, so the AI sees every word a visitor would see. Keep them here only.
 */
export const SHARE_TEXT = '{names} are getting married! {where}. Save the date and book your leave. {link}'
/** Artwork that came with a template (shared files, or pictures drawn for one person's template), as opposed to someone's own photo. */
export const isTemplateArt = (v: unknown): boolean => typeof v === 'string' && /^\/(api\/)?art\/|^\/api\/ai-images\/file\/[\w.]+\?art$/.test(v)

export const JOURNAL_DEFAULTS: Record<'Hero' | 'SaveDate' | 'Story' | 'Couple' | 'Roster' | 'Credits', Record<string, any>> = {
  Hero: {
    eyebrow: 'We’re getting married', title: 'Anika & Rohan', line: '11–14 February 2028 · Cancún, Mexico', native: '', art: '/art/wc-hero.svg', mono: 'A · R', rsvp: 'RSVP', links: [],
    hashtag: '#AnikaFoundHerRo', labelDays: 'days to go', labelCount: 'celebrations', labelNights: 'nights',
    binds: [{ bind: 'names', field: 'title', sample: 'Anika & Rohan' }, { bind: 'range', field: 'line', sample: '11–14 February 2028 · Cancún, Mexico' }, { bind: 'hashtag', field: 'hashtag', sample: '#AnikaFoundHerRo' }],
    sampleDays: 120, sampleCount: 6, sampleNights: 4
  },
  SaveDate: {
    eyebrow: 'Save the date', text: 'Save the date! After six years, two cities and one very nervous proposal, we’re getting married by the sea. Four days of haldi, henna, dancing and margaritas, and we want you there for all of it. Formal invitation to follow.',
    sign: 'With love, Anika & Rohan', photo: '/art/wc-photo.svg', caption: 'The two of us on the beach in Goa, December 2026', share: 'yes', shareText: SHARE_TEXT, shareLabel: 'Share on WhatsApp',
    binds: [{ bind: 'story', field: 'text', sample: 'Save the date! After six years, two cities and one very nervous proposal, we’re getting married by the sea. Four days of haldi, henna, dancing and margaritas, and we want you there for all of it. Formal invitation to follow.' }, { bind: 'love', field: 'sign', sample: 'With love, Anika & Rohan' }]
  },
  Story: {
    band: 'yes',       source: 'form', eyebrow: 'Six years, two cities', title: 'Our story', image: '/art/wc-proposal.svg',
    chapters: [
      { label: 'How we met', text: 'Diwali party at a friend’s flat in Bandra, Mumbai, October 2019. Rohan burnt the mithai, Anika laughed for ten minutes, and they argued about the best vada pav in the city until 2 am.' },
      { label: 'First date', text: 'Cutting chai at Marine Drive, followed by a very long walk.' },
      { label: 'Long distance', text: 'Anika moved to London for work in 2021. 412 video calls and 9 flights later, Rohan followed in 2023.' },
      { label: 'The proposal', text: 'Palolem Beach, Goa, 28 December 2026, at sunset. Rohan hid the ring in a coconut. Anika nearly drank it.' },
      { label: 'Why Cancún', text: 'Our first holiday together, and the place we promised to come back to.' },
    ],
    years: [
      { year: '2019', text: 'Met in Mumbai', image: '' }, { year: '2020', text: 'First trip together, Udaipur', image: '' }, { year: '2021', text: 'Long distance begins, Mumbai to London', image: '' },
      { year: '2023', text: 'Same city again, London', image: '' }, { year: '2024', text: 'Adopted Biscuit, our beagle', image: '/art/wc-beagle.svg' }, { year: '2026', text: 'Engaged in Goa', image: '' }, { year: '2028', text: 'Married in Cancún', image: '' },
    ]
  },
  Couple: {
    band: 'no',       source: 'form', eyebrow: 'Bride and groom', title: 'Meet the couple', photoLabel: 'Photo of {name}',
    people: [
      { name: '', sampleName: 'Anika', photo: '/art/wc-photo.svg', bio: 'Product designer in London. Grew up in Jaipur. Loves block printing, bad puns and Sunday markets. Will cry at every speech.' },
      { name: '', sampleName: 'Rohan', photo: '/art/wc-photo.svg', bio: 'Architect. Grew up in Delhi. Makes a mean butter chicken, owns too many sneakers and has been rehearsing his baraat dance since 2026.' },
    ]
  },
  Roster: {
    band: 'yes',       source: 'here', rowStyle: 'split', eyebrow: 'Our favourite people', title: 'Wedding party',
    cards: [
      { title: 'Bride’s side', tone: 'rose', rows: [{ a: 'Maid of honour', b: 'Riya Kapoor', c: '' }, { a: 'Bridesmaid', b: 'Tara Shah', c: '' }, { a: 'Bridesmaid', b: 'Meera Iyer', c: '' }, { a: 'Bridesmaid', b: 'Zoya Khan', c: '' }] },
      { title: 'Groom’s side', tone: 'teal', rows: [{ a: 'Best man', b: 'Ishaan Mehta', c: '' }, { a: 'Groomsman', b: 'Arjun Shah', c: '' }, { a: 'Groomsman', b: 'Kabir Malhotra', c: '' }, { a: 'Groomsman', b: 'Dev Rao', c: '' }] },
    ]
  },
  Credits: {
    band: 'no',
    lines: [
      { kind: 'lead', text: 'Together with their families' }, { kind: 'name', text: 'Mr Rajesh & Mrs Sunita Mehta' }, { kind: 'place', text: 'Jaipur' }, { kind: 'and', text: 'and' },
      { kind: 'name', text: 'Mr Vikram & Mrs Neelam Kapoor' }, { kind: 'place', text: 'New Delhi' },
    ]
  },
}
