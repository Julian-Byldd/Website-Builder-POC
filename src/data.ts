import type { Tone, AppState, El, ElType, Household, Section, Theme } from './types'

// Whole-site templates. The first three are from the template picker; Mehfil and Aangan have different page structures.
export const THEMES: Theme[] = [
  {
    id: 'rajwada',
    name: 'Rajwada',
    blurb: 'Carved arches, jade and rose. For palace and haveli weddings.',
    category: 'Royal & traditional',
    swatch: ['#123a33', '#e8a5a5', '#f3e9d2', '#d9c27a'],
    vars: {
      '--bg': '#143c35',
      '--bg2': '#0f2f2a',
      '--ink': '#f3e9d2',
      '--muted': '#b9c7b8',
      '--accent': '#d9c27a',
      '--accent-ink': '#143c35',
      '--line': 'rgba(217,194,122,.55)',
      '--serif': "'Cormorant Garamond', Georgia, serif",
    },
  },
  {
    id: 'sheesh-mahal',
    name: 'Sheesh Mahal',
    blurb: 'Champagne gold and ornamental borders, like a foil-pressed card.',
    category: 'Royal & traditional',
    swatch: ['#fbf4e4', '#c9a24e', '#9a7430', '#3a2a12'],
    vars: {
      '--bg': '#fbf4e4',
      '--bg2': '#f1e6c9',
      '--ink': '#3a2a12',
      '--muted': '#7a6847',
      '--accent': '#a8803a',
      '--accent-ink': '#fbf4e4',
      '--line': 'rgba(168,128,58,.6)',
      '--serif': "'Playfair Display', Georgia, serif",
    },
  },
  {
    id: 'linen',
    name: 'Linen',
    blurb: 'Airy, quiet and coastal, with lots of white space.',
    category: 'Modern & minimal',
    swatch: ['#ffffff', '#1d3b57', '#2f7ba5', '#e6d3a8'],
    vars: {
      '--bg': '#f3f8fb',
      '--bg2': '#e3eef5',
      '--ink': '#1d3b57',
      '--muted': '#5d7a92',
      '--accent': '#2f7ba5',
      '--accent-ink': '#ffffff',
      '--line': 'rgba(29,59,87,.35)',
      '--serif': "'DM Sans', system-ui, sans-serif",
    },
  },
  {
    id: 'mehfil',
    name: 'Mehfil',
    blurb: 'Centred, single column and airy. Big headings, photo on top, like an evening recital programme.',
    category: 'Luxury & editorial',
    swatch: ['#2a1226', '#e0a98f', '#f7e9e2', '#5a2a4c'],
    preset: {
      home: { layout: 'text', align: 'center', spacing: 'airy', headingSize: 'l' },
      event: { layouts: ['top'], align: 'center', spacing: 'airy', headingSize: 'l', bg: 'plain' },
    },
    vars: {
      '--bg': '#2a1226',
      '--bg2': '#1d0c1a',
      '--ink': '#f7e9e2',
      '--muted': '#cdb0b4',
      '--accent': '#e0a98f',
      '--accent-ink': '#2a1226',
      '--line': 'rgba(224,169,143,.5)',
      '--serif': "'Playfair Display', Georgia, serif",
    },
  },
  {
    id: 'aangan',
    name: 'Aangan',
    blurb: 'A courtyard of split pages: photo and text side by side, alternating left and right.',
    category: 'Floral & romantic',
    swatch: ['#f7ecdd', '#c4552b', '#4a2a1a', '#efdcc3'],
    preset: {
      home: { layout: 'right', align: 'left', spacing: 'comfortable', headingSize: 'm' },
      event: { layouts: ['right', 'left'], align: 'left', spacing: 'comfortable', headingSize: 'm', bg: 'theme' },
    },
    vars: {
      '--bg': '#f7ecdd',
      '--bg2': '#efdcc3',
      '--ink': '#4a2a1a',
      '--muted': '#8a6650',
      '--accent': '#c4552b',
      '--accent-ink': '#fff4e6',
      '--line': 'rgba(196,85,43,.45)',
      '--serif': "'Cormorant Garamond', Georgia, serif",
    },
  },
]

export const INVITE_LABEL = { everyone: 'Everyone', family: 'Family only', friends: 'Friends only', party: 'Wedding party' } as const
export const HOUSEHOLDS = { everyone: 6, family: 3, friends: 4, party: 2 } as const

// Extra looks for single event pages (Function themes). They are not offered as whole-site templates.
const fnTheme = (id: string, name: string, blurb: string, c: { bg: string; bg2: string; ink: string; muted: string; accent: string; accentInk: string }, serif = "'Playfair Display', Georgia, serif", photo = 'arch', title?: string): Theme => ({
  id, name, blurb, category: 'Function theme', photo,
  swatch: [c.bg, c.accent, c.ink, c.bg2],
  vars: { '--bg': c.bg, '--bg2': c.bg2, '--ink': c.ink, '--muted': c.muted, '--accent': c.accent, '--accent-ink': c.accentInk, '--line': c.accent + '99', '--serif': serif, ...(title ? { '--title': title } : {}) },
})
export const FUNCTION_THEMES: Theme[] = [
  fnTheme('fiesta-mexicana', 'Fiesta Mexicana', 'Bougainvillea arches by the pool', { bg: '#f5e6d3', bg2: '#ecd5bb', ink: '#4a2c20', muted: '#7d5a48', accent: '#1fa398', accentInk: '#ffffff' }, "'Playfair Display', Georgia, serif", 'marigold', '#b23a48'),
  fnTheme('marigold-morning', 'Marigold morning', 'Marigold strands and fresh greenery', { bg: '#f6c344', bg2: '#e9ac2a', ink: '#5b2c06', muted: '#7a4a14', accent: '#3b2305', accentInk: '#f6c344' }, "'Playfair Display', Georgia, serif", 'marigold', '#7a3b0c'),
  fnTheme('henna-garden', 'Henna garden', 'Garland canopies at golden hour', { bg: '#2f3a25', bg2: '#27311f', ink: '#eef0d8', muted: '#b9c29c', accent: '#dccb8a', accentInk: '#2f3a25' }, "'Cormorant Garamond', Georgia, serif", 'arch', '#dccb8a'),
  fnTheme('starlit-dance-floor', 'Starlit dance floor', 'Chandeliers and florals after dark', { bg: '#240a3a', bg2: '#180626', ink: '#f6e8ff', muted: '#bfa6dc', accent: '#e8b8ff', accentInk: '#240a3a' }, "'Playfair Display', Georgia, serif", 'mandala', '#e8b8ff'),
]
export const ALL_THEMES: Theme[] = [...THEMES, ...FUNCTION_THEMES]

export const themeOf = (id: string) => ALL_THEMES.find((t) => t.id === id) ?? THEMES[0]

export const ADD_MIME = 'application/x-wb-add'

export interface LibItem { key: string; label: string; type: ElType; variant?: string; text?: string }
export const LIBRARY: LibItem[] = [
  { key: 'papel', label: 'Papel picado', type: 'garland', variant: 'papel' },
  { key: 'marigold-garland', label: 'Marigold garland', type: 'garland', variant: 'marigold' },
  { key: 'monogram', label: 'Monogram', type: 'monogram' },
  { key: 'countdown', label: 'Countdown', type: 'countdown', variant: 'days' },
  { key: 'map', label: 'Map', type: 'map' },
  { key: 'dresscode', label: 'Dress code', type: 'dresscode' },
  { key: 'text', label: 'Text', type: 'text', text: 'Add your own words here.' },
]
export const SKETCHES: LibItem[] = ['cactus', 'marigold', 'paisley', 'moon', 'mandap', 'chandelier'].map((v) => ({
  key: `sketch-${v}`, label: v[0].toUpperCase() + v.slice(1), type: 'sketch' as ElType, variant: v,
}))
export const libFind = (key: string) => [...LIBRARY, ...SKETCHES].find((l) => l.key === key)

export const PHOTO_ART = [
  { id: 'arch', label: 'Arch' },
  { id: 'sea', label: 'Sea' },
  { id: 'mandala', label: 'Mandala' },
  { id: 'marigold', label: 'Marigold' },
]

const els = (order: ElType[], hidden: ElType[] = []): El[] =>
  order.map((type) => ({ id: type, type, visible: !hidden.includes(type) }))

const EVENT_ELS: ElType[] = ['heading', 'welcome', 'details', 'photo', 'countdown', 'rsvp']

const ev = (
  id: string,
  name: string,
  p: Partial<Section> & { themeId: string; date: string; time: string; venue: string; title: string; welcome: string; eyebrow: string },
): Section => ({
  id,
  kind: 'event',
  name,
  visible: true,
  inMenu: true,
  layout: 'right',
  align: 'left',
  spacing: 'comfortable',
  bg: 'theme',
  bgMode: 'theme',
  bgColour: '#1d3b57',
  bgImage: 'arch',
  invite: 'everyone',
  dateEnd: '',
  headingSize: 'm',
  els: els(EVENT_ELS),
  dress: '',
  photo: 'arch',
  ...p,
})

// Suggested events for an Indian wedding. All are visible in the preview by default.
export const SUGGESTED_EVENTS: Section[] = [
  ev('welcome-party', 'Welcome party', {
    themeId: 'linen', date: '2027-02-11', time: '7:00 pm', venue: 'Beach terrace',
    eyebrow: 'Thursday · Arrival night', title: 'Welcome party',
    welcome: 'Sandals in the sand, cocktails at sunset. Come say hello before the celebrations begin.',
    dress: 'Beach chic', photo: 'sea', layout: 'left',
  }),
  ev('haldi', 'Haldi', {
    themeId: 'sheesh-mahal', date: '2027-02-12', time: '10:00 am', venue: 'Garden lawn',
    eyebrow: 'Friday · Morning', title: 'Haldi',
    welcome: 'Turmeric, laughter and marigolds. Wear something you don’t mind getting golden.',
    dress: 'Yellow or white', photo: 'marigold', layout: 'right',
  }),
  ev('mehendi', 'Mehendi', {
    themeId: 'rajwada', date: '2027-02-12', time: '4:00 pm', venue: 'Courtyard',
    eyebrow: 'Friday · Afternoon', title: 'Mehendi',
    welcome: 'Henna artists, chai and music while the designs set.',
    dress: 'Greens and pastels', photo: 'mandala', layout: 'top', align: 'center',
  }),
  ev('sangeet', 'Sangeet', {
    themeId: 'rajwada', date: '2027-02-13', time: '8:00 pm', venue: 'Grand ballroom',
    eyebrow: 'Saturday · Evening', title: 'Sangeet night',
    welcome: 'Performances, dancing and a lot of dhol. Bring your best moves.',
    dress: 'Festive Indian', photo: 'arch', layout: 'behind', bg: 'pattern',
  }),
  ev('wedding', 'Wedding', {
    themeId: 'sheesh-mahal', date: '2027-02-14', time: '11:00 am', venue: 'Mandap by the sea',
    eyebrow: 'Sunday · Ceremony', title: 'The wedding',
    welcome: 'Together with our families, we invite you to witness the pheras and share our joy.',
    dress: 'Traditional', photo: 'marigold', layout: 'right', bg: 'accent',
  }),
  ev('reception', 'Reception', {
    themeId: 'rajwada', date: '2027-02-15', time: '7:30 pm', venue: 'Bombay deco ballroom',
    eyebrow: 'Monday · In your window', title: 'Dinner, toasts, dancing',
    welcome: 'We can’t wait to celebrate with you by the sea. Four days of haldi, henna, dancing and margaritas, and we want you there for all of it.',
    dress: 'Black tie / Indian formal', photo: 'arch', layout: 'right',
  }),
]

export const HOME: Section = {
  id: 'home',
  kind: 'home',
  name: 'Home · cover',
  themeId: 'rajwada',
  visible: true,
  inMenu: false,
  layout: 'text',
  align: 'left',
  spacing: 'comfortable',
  bg: 'theme',
  bgMode: 'theme',
  bgColour: '#1d3b57',
  bgImage: 'sea',
  invite: 'everyone',
  dateEnd: '',
  headingSize: 'l',
  els: els(['heading', 'details', 'countdown', 'welcome', 'photo'], ['photo']),
  eyebrow: 'The Jennifer & Ankush wedding',
  title: 'Partner one & Ankush',
  welcome: 'We can’t wait to celebrate with you by the sea. Four days of haldi, henna, dancing and margaritas.',
  date: '',
  time: '',
  venue: 'Cancún',
  dress: '',
  photo: 'sea',
}

export const DEFAULT_GUESTS: Household[] = [
  { id: 'g1', name: 'Sharma family', size: 4, group: 'family', events: ['reception'] },
  { id: 'g2', name: 'Patel family', size: 3, group: 'family', events: ['reception'] },
  { id: 'g3', name: 'Mehta family', size: 5, group: 'family', events: ['reception'] },
  { id: 'g4', name: 'College friends', size: 6, group: 'friends', events: ['reception'] },
  { id: 'g5', name: 'Work friends', size: 4, group: 'friends', events: ['reception'] },
  { id: 'g6', name: 'Wedding party', size: 8, group: 'party', events: ['reception'] },
]

export const initialState = (): AppState => ({
  mode: 'build',
  step: 1,
  slug: 'your-names',
  guests: structuredClone(DEFAULT_GUESTS),
  memories: [],
  photos: [],
  sections: [HOME, ...SUGGESTED_EVENTS.map((s) => structuredClone(s))],
  selectedId: 'reception',
  elSelected: null,
  device: 'desktop',
})

export const NEW_EVENT_TEMPLATE = (n: number, name?: string, themeId = 'linen'): Section => {
  const nm = name ?? `New event ${n}`
  return ev(`custom-${Date.now()}`, nm, {
    themeId, date: '2027-02-13', time: '5:00 pm', venue: 'Venue',
    eyebrow: 'Added event', title: nm, welcome: 'Tell your guests what to expect.',
  })
}

// Invitation tone: rewrites the welcome line on every event page (never the cover).
export const TONE_LABEL: Record<Tone, string> = { warm: 'Warm', playful: 'Playful', classic: 'Classic' }
export const TONE_NOTE: Record<Tone, string> = {
  warm: 'Heartfelt and personal, like a note from the family.',
  playful: 'Light, cheeky and full of energy.',
  classic: 'Formal and traditional, the way invitations were written.',
}
const TONES: Record<string, Record<Tone, string>> = {
  'welcome-party': {
    warm: 'We’d love to see you the evening before it all begins. Come relax by the water and catch up with us.',
    playful: 'Shoes off, drinks up! The party starts on the sand and so does the fun.',
    classic: 'Sandals in the sand, cocktails at sunset. Come say hello before the celebrations begin.',
  },
  haldi: {
    warm: 'A morning of blessings, turmeric and laughter with the people we love most. Wear something comfortable.',
    playful: 'Get yellow, get messy! Wear something you’re happy to see turned golden.',
    classic: 'Turmeric, laughter and marigolds. Wear something you don’t mind getting golden.',
  },
  mehendi: {
    warm: 'Settle in with chai, music and good company while the henna designs set. It will be a gentle afternoon.',
    playful: 'Henna, chai and gossip. Come early, stay for the dancing hands.',
    classic: 'Henna artists, chai and music while the designs set.',
  },
  sangeet: {
    warm: 'An evening of songs and dances prepared with love by the people closest to us. We hope you’ll sing along.',
    playful: 'Dhol on, shoes off, no excuses! Bring your best moves and your loudest cheer.',
    classic: 'Performances, dancing and a lot of dhol. Bring your best moves.',
  },
  wedding: {
    warm: 'With our families beside us, we’d be honoured to have you witness the pheras and share this moment.',
    playful: 'Seven pheras, one big yes! Come watch us tie the knot, then party like it’s a festival.',
    classic: 'Together with our families, we invite you to witness the pheras and share our joy.',
  },
  reception: {
    warm: 'After days of celebration, join us for an evening of dinner, toasts and dancing. We would love you there for all of it.',
    playful: 'One last night, zero regrets. Dinner, toasts and dancing till they turn the lights on!',
    classic: 'We can’t wait to celebrate with you by the sea. Four days of haldi, henna, dancing and margaritas, and we want you there for all of it.',
  },
}
const GENERIC: Record<Tone, string> = {
  warm: 'We’d be so happy to have you with us. Here is everything you need to know.',
  playful: 'You’re invited and we’re not taking no for an answer! Details below.',
  classic: 'Tell your guests what to expect.',
}
export const toneText = (sectionId: string, tone: Tone): string => (TONES[sectionId] ?? GENERIC)[tone]

/** Apply a whole-site template: theme on every page, plus its page structure when it has one. */
export function withTemplate(sections: Section[], id: string): Section[] {
  const preset = THEMES.find((t) => t.id === id)?.preset
  let i = 0
  return sections.map((s) => {
    if (!preset) return { ...s, themeId: id }
    if (s.kind === 'home') return { ...s, themeId: id, ...preset.home }
    const { layouts, ...rest } = preset.event
    return { ...s, themeId: id, ...rest, layout: layouts[i++ % layouts.length] }
  })
}
