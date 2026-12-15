# Website Builder POC: what we've used and what can be edited

## Overview

The POC is a website builder for an Indian wedding site. The main editor (`/`) is built on **Puck**, an open-source page editor for React that stores pages as JSON. It has two modes, switched from the top bar:

- **Build**: a four-step guided flow (template, wedding details, events, guests and memories) with a live preview.
- **Customise**: the Puck editor. A structure and library panel on the left, the live page in the middle, settings on the right.

Run it with `npm install` then `npm run dev` (http://localhost:3000).

| Route | What it is |
| --- | --- |
| `/` | The Puck editor (Build and Customise) |
| `/preview` | Read-only view of the page saved by the Puck editor, with a Desktop/Mobile toggle |
| `/classic` | The original hand-built editor, kept for comparison. Not used by Puck |
| `/classic/preview` | Read-only view for the classic editor |

Current scope:

- 5 templates (Rajwada, Sheesh Mahal, Linen, Mehfil, Aangan) and 4 function themes
- A cover plus 6 suggested events, all visible: Welcome party, Haldi, Mehendi, Sangeet, Wedding, Reception
- 3 invitation tones that rewrite the event welcome text
- No backend: everything is saved in the browser (localStorage). Publish is a button only

## Stack and project structure

Next.js 14 (App Router), React 18, TypeScript, `@measured/puck` 0.20.2, plain CSS. The editor is client-only because it uses localStorage and browser drag and drop.

| File | Role |
| --- | --- |
| `app/page.tsx` | Route `/`: loads the Puck editor (client only) |
| `app/preview/page.tsx` | Route `/preview`: renders the saved Puck data with Puck's `Render` |
| `app/classic/` | The original editor and its preview |
| `src/puck/PuckEditor.tsx` | The editor: top bar, left tabs, right panel, Build overlay |
| `src/puck/config.tsx` | Puck components (pages and elements), their fields, starting content |
| `src/puck/site.ts` | Whole-site actions on Puck's JSON: apply template, apply one theme, apply tone, and read what is currently used |
| `src/puck/adapter.ts` | Converts Puck data to the app state the Build steps use, and back |
| `src/api.ts` | `createApi`: every editing operation (details, events, guests, templates, tone) as functions over the app state |
| `src/previewContext.tsx` | Lets an editor supply its own site renderer (Puck uses its `Render`) |
| `src/data.ts` | Templates, function themes, suggested events, element library, tones |
| `src/types.ts`, `src/details.ts` | Types, and the Build validation rules (names, website link, step status) |
| `src/components/BuildMode.tsx`, `build/*` | The four Build steps |
| `src/components/SettingsParts.tsx` | Website settings panel and the "one theme for all events" modal |
| `src/components/RightPanel.tsx` | Page settings panel, also used by Puck for a selected page |
| `src/components/SiteNav.tsx` | Site header with the hamburger menu on narrow frames |
| `src/components/Decor.tsx`, `PhotoArt.tsx` | Sketches, garlands, map and theme decoration; placeholder photos (SVG) |
| `src/styles.css` | Editor UI, themed site styles and the dark Puck skin |
| `src/ai.ts`, `src/components/AiPanel.tsx`, `app/api/ai/route.ts` | AI editing (parked, see Limits) |

## How the data is stored

Puck stores the site as one JSON document: an ordered list of **pages**, each holding a list of **elements**. It is saved in the browser under `wb-puck-v4` (autosaved on every change; Publish also saves it). The last mode is saved under `wb-puck-mode`.

### Pages

| Type | What it is |
| --- | --- |
| `Cover` | Home · cover. Always first |
| `Event` | One per function. Has a name and can be reordered, hidden or deleted |

Page properties:

| Property | Values | Effect |
| --- | --- | --- |
| `themeId` | any template or function theme | Colours, fonts and decoration of that page |
| `layout` | right, left, top, text | Where the photo sits |
| `align` | left, center | Text alignment |
| `spacing` | compact, comfortable, airy | Padding and gaps |
| `bgMode` | theme, colour, image | Kind of background |
| `bg` | theme, pattern, plain, accent | Style when the background is Theme |
| `bgColour`, `bgImage` | colour, built-in art id | Used by Colour and Image |
| `photo` | art id or an uploaded image | Photo shown on the page |
| `show`, `inMenu` | yes / no | On the website, and in the menu |
| `invite` | everyone, family, friends, party | Invited by default |
| `name` | text | Name used in lists, the menu and the settings heading |
| `content` | list of elements | The page's content |

### Elements

Every element has `align` (left, center, right), `width` (full, wide, half), `spacing` (none, compact, comfortable, airy) and `show` (yes or no). Hidden elements are dimmed with a "Hidden" badge in the editor and removed from the preview.

| Element | Editable fields |
| --- | --- |
| Heading (Names / heading) | Small heading, title, size (small, medium, large) |
| Welcome | Text |
| Dates (cover) | Start and end date, location |
| Details (events) | Date, time, venue, dress code |
| Countdown | Date; style: days, hours and mins; days, functions and nights; or a "days to go" box |
| RSVP button | Label |
| Text | Free text |
| Garland | Marigold or Papel picado |
| Sketch | Cactus, Marigold, Paisley, Moon, Mandap, Chandelier |
| Map | Venue label |
| Monogram | Text |
| Dress code | Text |

### Root and extra data

The root of the JSON holds `template` (the template last applied) and `tone`, plus an `extra` block used by Build: website link (`slug`), guests (households), memories photos, uploaded photos, the current step and the template id. Build and Customise are two views of this one document, so they always agree.

## Templates, themes and tone

**Templates** (whole site) are defined in `THEMES` in `src/data.ts`. Each is a set of CSS variables (background, text, accent, font). Applying one copies its theme to every page. Mehfil and Aangan also carry a layout preset, so applying them changes the page structure too.

| Template | Look | Layout it applies |
| --- | --- | --- |
| Rajwada | Carved arches, jade and rose | None (colours and type only) |
| Sheesh Mahal | Champagne gold, foil-pressed | None |
| Linen | Airy, coastal, lots of white | None |
| Mehfil | Plum and rose gold, big headings | Centred, single column, photo on top, airy |
| Aangan | Cream and terracotta courtyard | Split pages, photo alternating right and left |

**Function themes** are separate from templates and are used for individual event pages, or for all events at once. Each draws its own background decoration.

| Theme | Look | Decoration |
| --- | --- | --- |
| Fiesta Mexicana | Cream, crimson heading, teal accent | Bunting and a cactus |
| Marigold morning | Yellow with dots, brown text | Hanging garland |
| Henna garden | Dark olive, gold | Spiral |
| Starlit dance floor | Deep purple, lilac | Moon and stars |

**Invitation tone** (Warm, Playful, Classic) rewrites the welcome text of every event page. The cover is not changed. Applying a tone replaces any welcome text edited by hand.

Templates are code, not stored data (see Limits).

## The editor (Customise mode)

### Top bar

Back arrow (to the classic editor), Build and Customise toggle, website URL, cloud icon, publish status, Add collaborators (button only), undo and redo (Puck's history), Desktop and Mobile toggle, an eye button for `/preview`, and Publish (saves the data and shows a message). The bar drops lower-priority items on narrower windows so Publish stays visible.

### Left panel (four tabs)

| Tab | What it does |
| --- | --- |
| Structure | "Select to edit, drag to reorder". Website settings row, Home · cover, then Events. Selecting a page opens its elements; drag rows or use the arrows to reorder pages (cover stays first) and elements; eye icon hides or shows an element |
| Add | Library tiles: Papel picado, Marigold garland, Monogram, Countdown, Map, Dress code, Text, and six sketches. Tap a tile to add it to the selected page, or drag it onto a page. **+ New custom event**, then Puck's own Cover page, Event page, Heading, Welcome, Dates, Details and RSVP blocks |
| Photos | Photo for the selected page: four built-in art styles or upload your own (uploads are shrunk) |
| Templates | The five templates with an eye preview of your own content (Desktop and Mobile) and **Use this template** |

### Right panel

What it shows depends on the selection:

| Selection | Right panel |
| --- | --- |
| Nothing (Website settings row) | **Your whole website**: Template with Browse templates, Function themes ("Use one theme for all events" modal with a dropdown and a "What changes" list), Invitation tone. It reads the page, so the current template, tone and shared theme are shown |
| A page | **Page settings** with the groups Theme, Content, Layout, Background (Theme, Colour, Image), Reuse this style (copy to one event or all, reset), and Visibility (invited by default, household count, show in menu, hide, delete). The heading shows the page's own name |
| An element | Puck's fields for that element, including align, width, spacing and Show or Hide. The heading shows the element name and the page it belongs to |

### Other behaviour

- **Select:** click a page or element on the canvas, or a row in Structure. Clicking Home · cover selects its names heading for editing.
- **Mobile frames:** at phone width the nav links collapse into a hamburger menu.
- **Preview site:** the eye button opens `/preview`, which shows the last autosaved data.

## Build mode (4 steps)

Build is shown over the editor, below the top bar. A stepper, progress bar, Back and Continue footer, and from step 2 a live preview drawn from the same data with Puck's `Render`.

| Step | What it does | Rules |
| --- | --- | --- |
| 1 Template | Template grid with category filters, eye preview, "Use this template" then "Continue with this" | Five templates exist, so the other category filters show an empty message |
| 2 Wedding details | Two names, optional wedding title, first and last day, location, website link, cover photo and welcome message | Continue stays disabled until both names are filled and the link is valid and available |
| 3 Events | List with Hidden badge, date, venue, dress code and household count. Click an event for the Edit event modal (details, photo and dress code, **Show this event on the website**); "•••" menu to hide, move or delete; add an event with quick chips | Household counts come from step 4 |
| 4 Guests & memories | Households with size, group and per-event invites; memories photo gallery | Memories show above the RSVP block |

Build edits the same JSON as Customise. For example, a name typed in step 2 updates the cover heading, and hiding an event in step 3 hides its page.

How it connects: `adapter.ts` presents the Puck pages as the app state the Build steps already understand (`toState`) and writes any change back into the pages (`fromState`). `createApi` in `src/api.ts` holds the operations; the Build steps call them and never touch Puck directly.

## Interactions

- **Reorder pages:** drag the grip in Structure, or use the arrows. The cover stays first.
- **Reorder elements:** drag rows within a page in Structure, or drag the element on the canvas.
- **Add elements:** tap or drag from the Add tab.
- **Hide and show:** the eye icon on elements, the page Visibility group, and the Edit event modal in Build.
- **Device:** the Desktop and Mobile toggle changes the canvas width.
- **History:** undo and redo use Puck's history.
- **Saving:** autosaved in the browser; a refresh keeps your edits.

## Limits and known gaps

- **No backend.** Everything is in localStorage. Publish, custom domain, collaborators and the "Ask" box are not built. There is no real RSVP or guest storage, and "Manage guests" shows a placeholder message.
- **Templates and themes are code**, not stored data. They can't be added or shared without changing `src/data.ts`. Template thumbnails are small drawn SVGs, and the map is a drawn placeholder.
- **Nav links are fixed.** The site header links list the six suggested events and don't follow pages you add, rename or hide.
- **Photo is a page setting**, not a separate element on the canvas.
- **Tone overwrites** hand-edited welcome text on event pages.
- **Classic editor** (`/classic`) keeps its own saved data (`wb-poc-v4`) and is not synced with Puck.
- **AI editing** (a prompt that proposes validated changes, with an offline keyword fallback) is written but turned off in the UI. The route needs `ANTHROPIC_API_KEY` to use Claude.
- **Puck CSS is matched by partial class names** to restyle its header, so a Puck upgrade may need those rules checked.
- **Not tried in a browser by the author:** most Puck screens and the Build flow on Puck data were checked only by type-check and page-load tests. Walk through them and report anything that doesn't update.

Possible next steps:

- [ ] Store templates as data (JSON or database records), with a list the editor loads
- [ ] Nav links that follow the pages
- [ ] Backend storage for sites, guests and RSVPs, and a real Publish
- [ ] Remove the classic editor once Puck covers everything
- [ ] Turn the AI editing back on in the UI
- [ ] Export the site as static HTML
