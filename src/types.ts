export type ElType =
  | 'heading' | 'welcome' | 'details' | 'photo' | 'countdown' | 'rsvp'
  | 'garland' | 'monogram' | 'map' | 'dresscode' | 'text' | 'sketch'
export type Layout = 'right' | 'left' | 'top' | 'behind' | 'text'
export type Align = 'left' | 'center'
export type Spacing = 'compact' | 'comfortable' | 'airy'
export type Background = 'theme' | 'pattern' | 'plain' | 'accent'
export type HeadingSize = 's' | 'm' | 'l'

export type ElAlign = 'left' | 'center' | 'right'
export type ElWidth = 'full' | 'wide' | 'half'
export type ElSpacing = 'none' | 'compact' | 'comfortable' | 'airy'
export type ElBg = 'none' | 'soft' | 'accent' | 'colour'
export type BgMode = 'theme' | 'colour' | 'image'
export type Invite = 'everyone' | 'family' | 'friends' | 'party'

export interface El {
  // per-element style (undefined = inherit from the section)
  align?: ElAlign
  width?: ElWidth
  spacing?: ElSpacing
  bg?: ElBg
  bgColour?: string
  id: string // unique per instance (core elements use their type as id)
  type: ElType
  visible: boolean
  variant?: string // sketch / garland style, countdown style
  text?: string // free text element
}

export interface Section {
  id: string
  kind: 'home' | 'event'
  name: string // label in the structure list / menu
  themeId: string
  visible: boolean
  inMenu: boolean
  layout: Layout
  align: Align
  spacing: Spacing
  bg: Background // style of the theme background (when bgMode = theme)
  bgMode: BgMode
  bgColour: string
  bgImage: string
  invite: Invite
  dateEnd: string // cover only: overrides the derived end date
  headingSize: HeadingSize
  els: El[]
  eyebrow: string
  title: string
  welcome: string
  date: string // ISO yyyy-mm-dd (events only)
  time: string
  timeEnd?: string
  city?: string
  venue: string
  dress: string
  photo: string // built-in art id or data URL
}

export interface Theme {
  id: string
  /** a reference template: still works for projects that use it, but is not offered in pickers */
  hidden?: boolean
  name: string
  blurb: string
  category: string
  vars: Record<string, string>
  swatch: string[]
  photo?: string
  order?: number
  style?: TemplateStyle
  art?: TemplateArt
  preset?: Preset
  /** Ready-made pieces this template puts on the cover page (stickers, polaroids, the envelope...). */
  starter?: Starter
  /** layout = a page per event; scrapbook = one card, events live in the Details sheet; website = one illustrated scrolling page with a section per event. Worked out from the template when missing. */
  kind?: TemplateKind
  /** Written by the AI assistant (only these can be deleted from the editor). */
  aiCreated?: boolean
}
export type TemplateKind = 'layout' | 'scrapbook' | 'website'
export const KIND_LABEL: Record<TemplateKind, string> = { layout: 'Layouts', scrapbook: 'Scrapbook invitations', website: 'Illustrated websites' }
export const KIND_NOTE: Record<TemplateKind, string> = {
  layout: 'Classic designs. Every event you add becomes its own page.',
  scrapbook: 'One illustrated card. Tap Details to see the events: a new event is added to that list, not as a page.',
  website: 'One long illustrated page. A new event becomes a new section on it.',
}
export const templateKind = (t?: { id: string; kind?: TemplateKind; starter?: Starter }): TemplateKind =>
  t?.kind ?? (t?.id.startsWith('garden-') ? 'website' : t?.starter?.cover?.some((b) => b.type === 'TapSticker') ? 'scrapbook' : 'layout')

/** An extra page a template adds to the site (travel and stay, gifts and questions...). It is a normal page of the site but not an event: no RSVP, no guest list. */
export interface StarterPage {
  name: string
  /** before = above the event pages, after = below them */
  place: 'before' | 'after'
  props?: Record<string, unknown>
  content: { type: string; props: Record<string, unknown> }[]
}

/** The couple's story, written once in the form (Build, step 2) and shown by every template that has a story section. */
export interface StoryData {
  /** small line above "Our story" */
  eyebrow?: string
  /** "How we met", "The proposal"... */
  chapters?: { label: string; text: string }[]
  /** a short timeline: 2019 Met in Mumbai */
  years?: { year: string; text: string; image?: string }[]
  /** pictures: beside the story, and one of each of the two */
  photo?: string
  photoA?: string
  photoB?: string
  /** a line about each of the two */
  bioA?: string
  bioB?: string
  hashtag?: string
  /** answers to the extra questions of long-page templates, by group (see storyForm.ts) */
  more?: Record<string, any>
}
// A field that was never touched is undefined, and the template's sample words stay; once it is written (even emptied) the form's value is what shows.

export interface Starter {
  cover: { type: string; props: Record<string, unknown> }[]
  /** Extra settings for the cover page itself (for example the narrow card shape). */
  coverProps?: Record<string, unknown>
  /** Existing cover pieces that stay and are moved into place, by block type. */
  keep?: Record<string, Record<string, unknown>>
  /** An opening page guests see first (a letter, an envelope...): its own page, laid out freely like the cover. */
  opening?: { props?: Record<string, unknown>; content: { type: string; props: Record<string, unknown> }[] }
  /** Extra pages that are not events, placed before or after the event pages. */
  pages?: StarterPage[]
  /** Pictures for the event pages, by a word in the event name ("haldi", "sangeet"...). Used when the template is chosen. */
  eventArt?: Record<string, string>
  /** events = the menu lists the event pages (default); pages = it lists Home and the extra pages, and the events are articles inside the site. */
  menu?: 'events' | 'pages'
  /** The pages are real website sections: full width of the screen, as tall as their content, not scaled to one screen each and no snapping while scrolling. */
  flow?: boolean
}

/** Layout a template applies to the pages (templates with different structure). */
export interface Preset {
  home: { layout: Layout; align: Align; spacing: Spacing; headingSize: HeadingSize }
  event: { layouts: Layout[]; align: Align; spacing: Spacing; headingSize: HeadingSize; bg: Background }
}

export type Group = 'family' | 'friends' | 'party'
export interface Household {
  id: string
  name: string
  size: number
  group: Group
  events: string[] // ids of events this household is invited to
}

/** A shareable invitation link: one per group of guests, with just their events. */
export interface Person { name: string; email: string; sent?: boolean }
export interface InviteLink {
  people?: Person[] // who this link is for (sample names, no real people)
  id: string
  name: string
  events: string[] // ids of the events on this link
  shared: boolean
  created: string // e.g. '6 Dec'
  replies: number
  guests: number
}
export interface RsvpQuestion { ask: string; follow: string }
export interface RsvpSettings {
  replyBy: string // ISO date, replies close after it
  onlyOwn: boolean // each link shows only its own events
  password: boolean
  passcode: string
  questions: Record<string, RsvpQuestion> // per event id
}

export interface AppState {
  links?: InviteLink[]
  rsvp?: RsvpSettings
  mode: 'build' | 'customise'
  step: 1 | 2 | 3 | 4
  slug: string // website link: <slug>.<NEXT_PUBLIC_ROOT_DOMAIN>
  guests: Household[]
  memories: string[] // photo data URLs shown in the memories gallery
  photos: string[] // uploaded photo library (data URLs)
  sections: Section[]
  selectedId: string
  templateId?: string // site-wide template in use
  elSelected: string | null // El.id
  tone?: Tone
  device: 'desktop' | 'mobile'
  /** The couple's story, written in the form; templates with a story section show it. */
  story?: StoryData
}

export const EL_LABEL: Record<ElType, string> = {
  heading: 'Heading',
  welcome: 'Welcome text',
  details: 'Event details',
  photo: 'Photo',
  countdown: 'Countdown',
  rsvp: 'RSVP button',
  garland: 'Garland',
  monogram: 'Monogram',
  map: 'Map',
  dresscode: 'Dress code',
  text: 'Text',
  sketch: 'Sketch',
}

export const VARIANT_LABEL: Record<string, string> = {
  papel: 'Papel picado', marigold: 'Marigold', cactus: 'Cactus', paisley: 'Paisley',
  moon: 'Moon', mandap: 'Mandap', chandelier: 'Chandelier',
}

export const elLabel = (e: El) =>
  e.type === 'sketch' ? 'Sketch' : e.type === 'garland' ? (e.variant === 'papel' ? 'Papel picado' : 'Marigold garland') : e.type === 'countdown' && e.variant === 'days' ? 'Countdown' : EL_LABEL[e.type]

export type Tone = 'warm' | 'playful' | 'classic'

/** Shape and ornament options a template can set, beyond colours and layout. */
export interface TemplateStyle {
  photoShape?: 'rect' | 'rounded' | 'arch' | 'circle' | 'oval' | 'hex'
  frame?: 'none' | 'line' | 'double' | 'arch'
  divider?: 'none' | 'scallop' | 'zigzag' | 'line'
  button?: 'pill' | 'rounded' | 'square'
  title?: 'normal' | 'uppercase' | 'italic'
  pattern?: 'none' | 'dots' | 'diamonds' | 'lines'
}

/** Artwork that belongs to a template: a faint background picture and a few decorations. */
export interface TemplateArt {
  background?: { image: string; opacity?: number }
  decor?: { kind: 'garland' | 'sketch'; variant: string; position: 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' }[]
}
