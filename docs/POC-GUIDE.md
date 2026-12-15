# Website Builder POC: what we've used and what can be edited

## Overview

The POC is a working Customise screen for an Indian wedding website: a live preview in the middle, a structure/library panel on the left and page settings on the right. Run it with `npm install` then `npm run dev` (http://localhost:3000). The read-only site view is at `/preview`.

Current scope:

- 3 themes only: Rajwada, Sheesh Mahal and Linen
- A cover plus 6 suggested events, all visible in the preview: Welcome party, Haldi, Mehendi, Sangeet, Wedding, Reception
- 12 element types (13 items in the Add library, including decor and sketches) that can be added, moved, edited and removed
- No backend: everything is saved in the browser (localStorage)

## Stack and project structure

Next.js 14 (App Router) + React 18 + TypeScript, plain CSS, no UI library. Drag and drop uses the native HTML5 API. The editor (`/`) is client-only because it uses localStorage; `/preview` renders the saved site read-only and is the base for Publish.

| File | Role |
| --- | --- |
| `app/layout.tsx`, `app/page.tsx` | Next.js shell and the editor route `/` |
| `app/preview/page.tsx` | Read-only site view at `/preview` |
| `src/types.ts` | Types for sections, elements, themes and labels |
| `src/data.ts` | The 3 themes, 6 suggested events, cover, element library, sketches |
| `src/hooks.ts` | Undo/redo with localStorage, drag-reorder hook, clock |
| `src/App.tsx` | State and the `Api` of actions used by all panels |
| `src/components/Preview.tsx` | Live site preview, section toolbar, drop targets |
| `src/components/LeftPanel.tsx` | Structure, Add, Photos and Templates tabs |
| `src/components/RightPanel.tsx` | Page settings and Element panels |
| `src/components/Decor.tsx` | Sketches, garlands and map artwork (SVG) |
| `src/components/PhotoArt.tsx` | Themed placeholder photos (SVG) |
| `src/styles.css` | Editor UI and the themed site styles |

## Data model

The whole site is one ordered list of sections. The cover is a section with `kind: home`, pinned first. Every event is a section with `kind: event`. Each section owns an ordered list of elements, so the same layout and theme controls work for all of them.

| Section field | Values | Effect |
| --- | --- | --- |
| `themeId` | rajwada, sheesh-mahal, linen | Colours and fonts of that section only |
| `layout` | right, left, top, behind, text | Where the photo sits |
| `align` | left, center | Text alignment |
| `spacing` | compact, comfortable, airy | Padding and gaps |
| `bg` | theme, pattern, plain, accent | Section background |
| `headingSize` | s, m, l | Title size |
| `visible`, `inMenu` | true / false | On the website, and in the top menu |
| `eyebrow`, `title`, `welcome` | text | Small heading, title, welcome text |
| `date`, `time`, `venue`, `dress` | text | Event details |
| `photo` | art id or uploaded image | Photo shown in the section |
| `els` | list of elements | Order of content blocks |

An element has an `id`, a `type`, `visible`, and optionally a `variant` (style) or `text`. Core elements use their type as id; added elements get a unique id, so a page can hold several sketches.

## Themes

Each section picks one of three themes. A theme is a set of CSS variables, so adding a fourth means adding one entry in `src/data.ts`. Decor, sketches and the map read these variables, so they recolour automatically.

| Theme | Look | Background | Text | Accent |
| --- | --- | --- | --- | --- |
| Rajwada | Carved arches, jade and rose | #143c35 | #f3e9d2 | #d9c27a |
| Sheesh Mahal | Champagne gold, foil-pressed | #fbf4e4 | #3a2a12 | #a8803a |
| Linen | Airy, coastal, lots of white | #f3f8fb | #1d3b57 | #2f7ba5 |

Theme can be set per section (Page settings › Theme), or for the whole site from the Templates tab. "Apply to all events" copies a section's theme and layout to every event.

## Element library

Core elements exist on every section. The rest come from the Add tab: tap a tile to add it to the selected page, or drag it onto any section in the preview.

| Element | Source | Editable in the Element panel |
| --- | --- | --- |
| Heading | Core | Wording in Page settings › Content; hide or show |
| Welcome text | Core | Wording in Page settings › Content; hide or show |
| Event details | Core | Date, time, venue and dress code in Page settings; hide or show |
| Photo | Core | Photos tab (4 built-in art styles or upload); position follows Layout |
| Countdown | Core and Add | Core shows days/hours/mins (cover: days, functions, nights); the Add version is a boxed "N days to go" |
| RSVP button | Core | Hide or show |
| Papel picado | Add › Garland | Style switch to Marigold |
| Marigold garland | Add › Garland | Style switch to Papel picado |
| Monogram | Add | Initials come from the cover title |
| Map | Add | Venue label |
| Dress code | Add | Dress code text |
| Text | Add | Free text |
| Sketch (Cactus, Marigold, Paisley, Moon, Mandap, Chandelier) | Add › Sketches | Switch between the 6 sketches |

Sketches are line art drawn in the accent colour of the page theme. The preview also ends with a site-wide "Will you celebrate with us?" RSVP block.

## Editable options

Selecting a section shows Page settings; selecting an element inside it shows the Element panel.

| Panel group | Option | Choices |
| --- | --- | --- |
| Theme | Theme for this section | Rajwada, Sheesh Mahal, Linen |
| Content | Text fields | Small heading, title, welcome text, date, time, venue, dress code (cover: location) |
| Layout | Photo placement | Photo right, Photo left, Photo on top, Photo behind, Text only |
| Layout | Alignment | Left, Centre |
| Layout | Spacing | Compact, Comfortable, Airy |
| Layout | Heading size | Small, Medium, Large |
| Background | Style | Theme, Pattern, Plain, Accent |
| Reuse this style | Apply to all events | Copies theme, layout, alignment, spacing, background and heading size |
| Visibility | Show on website, show in menu, delete event | Events only; the cover is always visible |
| Element panel | Per element | Text, sketch or garland style, dress code, venue; hide (core) or remove (added) |

Other places to edit: the Photos tab swaps a section's photo, the Templates tab restyles the whole site, and the Add tab restores hidden events or creates a custom one.

## Build mode (4 steps)

The Build / Customise switch in the top bar changes mode. Build walks through four steps with a stepper, progress bar, Back/Continue footer and, from step 2, a live preview.

| Step | What it does | Rules |
| --- | --- | --- |
| 1 Template | Template grid with category filters, eye preview in a modal, "Use this template" then "Continue with this" | Only 3 templates exist, so filters for other categories show an empty message |
| 2 Wedding details | Two names, optional wedding title, first and last day, location, website link, cover photo and welcome message | Continue stays disabled until both names are filled and the link is valid and available |
| 3 Events | List with Hidden badge, date, venue, dress code and household count; "•••" menu (edit, hide or show, move, delete); inline edit; add an event with quick chips | Household counts come from step 4 |
| 4 Guests & memories | Households with size, group and per-event invites; memories photo gallery | Memories show above the RSVP block on the site |

Build fields are stored on the cover section, so Build and Customise always show the same names, dates and welcome text. Uploaded photos are downscaled before they are saved.

## Per-element style and cover editing

Every element except Photo has its own Position & style controls in the Element panel:

| Control | Choices |
| --- | --- |
| Alignment | Page (inherit), Left, Centre, Right |
| Width | Full, Wide (75%), Half (50%): narrow an element, then align it to move it left, centre or right |
| Spacing | Default, None, Compact, Comfortable, Airy (space above and below) |
| Background | None, Soft, Accent, Colour (with a colour picker) |

Page background has three modes: Theme (with Default, Pattern, Plain, Accent styles), Colour (picker, text colour adjusts automatically) and Image (built-in art or upload). "Reuse this style" copies layout, background and heading size to one event or all events; "Reset to the theme's style" clears them. Visibility has "Invited by default" (Everyone, Family only, Friends only, Wedding party), a household count, and "Hide this page".

Choosing Home · cover selects its names and dates. Edit them in the panel (names, location, start and end date, or "Use event dates") or click the text in the preview. Headings, welcome text and free text are editable in place once selected.

## Interactions

- **Select:** click a section or an element in the preview, or a row in the Structure list; the preview scrolls to the selected section.
- **Reorder events:** drag the grip in the Structure list, drag the "Drag" handle in the preview toolbar, or use the up and down buttons. The cover stays first.
- **Reorder elements:** drag rows in the selected event's element list. The photo is placed by Layout, not by its row.
- **Add elements:** tap a tile in the Add tab, or drag it onto a section.
- **Hide and show:** the eye icon on elements, "Hide" on a section, and "Show" in the hidden-events list.
- **Device:** Desktop and Mobile buttons resize the preview; layouts stack on narrow widths.
- **History:** undo and redo (Ctrl+Z, Ctrl+Y) cover every change; Reset restores the default site.
- **Saving:** state is stored in the browser, so a refresh keeps your edits.

## Limits and next steps

Not built yet:

- Build mode (Wedding details, Events and Guests & memories forms) and the template picker step
- Publish, custom domain, collaborators and the "Ask Noor" assistant: buttons only
- Real photos: built-in art is SVG, uploads are not compressed and may exceed browser storage
- Real RSVP collection and guest data
- The map is a drawn placeholder, not a live map

Possible next steps:

- [ ] Build mode forms that fill the cover and events
- [ ] Per-element styling (size, colour, alignment)
- [ ] Free positioning of elements within a section
- [ ] A fourth and fifth theme as data-only additions
- [ ] Export the site as static HTML
- [ ] Backend storage for sites and RSVPs
