import type { Tone, AppState, El, ElType, Household, InviteLink, RsvpSettings, Section, Theme } from './types'
import rajwada from '../templates/rajwada.json'
import sheeshMahal from '../templates/reference/sheesh-mahal.json'
import linen from '../templates/reference/linen.json'
import mehfil from '../templates/reference/mehfil.json'
import aangan from '../templates/reference/aangan.json'
import amalfi from '../templates/reference/amalfi.json'
import invRoyal from '../templates/reference/inv-royal.json'
import invTemple from '../templates/inv-temple.json'
import invMehndi from '../templates/reference/inv-mehndi.json'
import invBotanical from '../templates/reference/inv-botanical.json'
import invMinimal from '../templates/reference/inv-minimal.json'
import invBoho from '../templates/reference/inv-boho.json'
import invCelestial from '../templates/reference/inv-celestial.json'
import invTropical from '../templates/reference/inv-tropical.json'
import invDeco from '../templates/reference/inv-deco.json'
import gardenTuscany from '../templates/reference/garden-tuscany.json'
import gardenSantorini from '../templates/reference/garden-santorini.json'
import gardenJaipur from '../templates/reference/garden-jaipur.json'
import gardenProvence from '../templates/reference/garden-provence.json'
import watercolour from '../templates/watercolour.json'
import rajasthaniWatercolour from '../templates/rajasthani-watercolour.json'

// Whole-site templates live in /templates/*.json (one file each). The API at /api/templates serves the same folder,
// so a template dropped in there shows up in the editor without a code change.
/** The templates people can pick. The others stay in templates/reference/: projects already on them still open, and the AI copies from them, but they are not offered. */
const SHOWN = ['rajwada', 'inv-temple', 'watercolour', 'rajasthani-watercolour']
export const THEMES: Theme[] = [rajwada, sheeshMahal, linen, mehfil, aangan, amalfi, invRoyal, invTemple, invMehndi, invBotanical, invMinimal, invBoho, invCelestial, invTropical, invDeco, gardenTuscany, gardenSantorini, gardenJaipur, gardenProvence, watercolour, rajasthaniWatercolour].map((t) => ({ ...t, ...(SHOWN.includes(t.id) ? {} : { hidden: true }) })) as unknown as Theme[]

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

/** Themes made by the AI are saved inside the site (root.props.customThemes) and added here when the site is opened. */
export const themeListeners = new Set<() => void>()
export function registerCustomThemes(list: Theme[] | undefined) {
  let changed = false
  for (const t of list ?? []) {
    const i = ALL_THEMES.findIndex((x) => x.id === t.id)
    if (i >= 0) { if (JSON.stringify(ALL_THEMES[i]) !== JSON.stringify(t)) { ALL_THEMES[i] = t; changed = true } } else { ALL_THEMES.push(t); changed = true }
  }
  if (changed) themeListeners.forEach((f) => f())
}
/** The looks made by the AI assistant for this site (they sit in ALL_THEMES after the built-in templates and function themes). */
/** The templates offered in pickers and to the AI (everything in THEMES except the reference ones). */
export const shownThemes = (): Theme[] => THEMES.filter((t) => !t.hidden)
export const customThemes = (): Theme[] => ALL_THEMES.filter((t) => !THEMES.some((x) => x.id === t.id) && !FUNCTION_THEMES.some((x) => x.id === t.id))
/** Looks deleted in this session: they are also taken out of the site's saved list the next time it is saved. */
export const deletedLooks = new Set<string>()
/** Takes a look made by the AI out of the lists (it was deleted from the site). */
export function forgetCustomTheme(id: string) {
  deletedLooks.add(id)
  const i = ALL_THEMES.findIndex((x) => x.id === id)
  if (i >= 0 && !THEMES.some((x) => x.id === id)) ALL_THEMES.splice(i, 1)
  themeListeners.forEach((f) => f())
}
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
export const SKETCH_VARIANTS = ['cactus', 'marigold', 'paisley', 'moon', 'mandap', 'chandelier', 'owl', 'candle', 'castle', 'stars', 'wand', 'book', 'key', 'diya', 'lotus', 'elephant', 'rings', 'palm', 'sun', 'heart', 'feather', 'lightning', 'clapper', 'balloon', 'crown']
export const SKETCHES: LibItem[] = SKETCH_VARIANTS.map((v) => ({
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
  ev('wedding', 'Wedding', {
    themeId: 'sheesh-mahal', date: '2027-02-14', time: '11:00 am', venue: 'Mandap on the lawn',
    eyebrow: 'Sunday · Ceremony', title: 'The wedding',
    welcome: 'Together with our families, we invite you to witness the pheras and share our joy.',
    dress: 'Traditional', photo: 'marigold', layout: 'right', bg: 'accent',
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
  welcome: 'We can’t wait to celebrate with you. Four days of haldi, henna, dancing and far too many sweets.',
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
]

export const DEFAULT_LINKS: InviteLink[] = [
  { id: 'l1', name: 'Family & close friends', events: ['reception'], shared: false, created: '6 Dec', replies: 0, guests: 0,
    people: [{ name: 'Asha Verma', email: 'asha.verma@example.com' }, { name: 'Rohan Mehta', email: 'rohan.mehta@example.com' }, { name: 'Priya Nair', email: 'priya.nair@example.com' }, { name: 'Kabir Shah', email: 'kabir.shah@example.com' }] },
  { id: 'l2', name: 'Wedding guests', events: ['reception'], shared: false, created: '7 Dec', replies: 0, guests: 0,
    people: [{ name: 'Meera Iyer', email: 'meera.iyer@example.com' }, { name: 'Dev Kapoor', email: 'dev.kapoor@example.com' }, { name: 'Sara Khan', email: 'sara.khan@example.com' }] },
]
export const DEFAULT_RSVP: RsvpSettings = {
  replyBy: '2027-11-11', onlyOwn: true, password: false, passcode: '',
  questions: { reception: { ask: 'Will you join us?', follow: 'Shuttle back to the hotel?' } },
}

export const initialState = (): AppState => ({
  mode: 'build',
  step: 1,
  slug: 'your-names',
  guests: structuredClone(DEFAULT_GUESTS),
  memories: [],
  photos: [],
  links: structuredClone(DEFAULT_LINKS),
  rsvp: structuredClone(DEFAULT_RSVP),
  sections: [HOME, ...SUGGESTED_EVENTS.map((s) => structuredClone(s))],
  selectedId: 'wedding',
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
    classic: 'We can’t wait to celebrate with you. Four days of haldi, henna, dancing and far too many sweets, and we want you there for all of it.',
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
    if (!preset) return { ...s, themeId: id, bgMode: 'theme' }
    if (s.kind === 'home') return { ...s, themeId: id, bgMode: 'theme', ...preset.home }
    const { layouts, ...rest } = preset.event
    return { ...s, themeId: id, bgMode: 'theme', ...rest, layout: layouts[i++ % layouts.length] }
  })
}
