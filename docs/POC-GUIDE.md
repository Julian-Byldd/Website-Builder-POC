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
| `templates/*.json`, `app/api/templates/` | The template files, and the API that serves them |
| `src/templates.ts` | Template validation, and loading from the API |
| `src/data.ts` | Function themes, suggested events, element library, tones |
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

**Templates** (whole site) are JSON files in `templates/`, loaded into `THEMES` in `src/data.ts`. Each is a set of CSS variables (background, text, accent, font). Applying one copies its theme to every page. Mehfil and Aangan also carry a layout preset, so applying them changes the page structure too.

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

### Template shapes

Besides colours and layout, a template can set shapes and ornaments in an optional `style` block: photo shape (rectangle, rounded, arch, circle, oval, hexagon), page frame (line, double, arch), bottom divider (scallop, zigzag, line), RSVP button shape, heading style (uppercase, italic) and a background pattern (dots, diamonds, lines). They are applied as attributes on each page, so they work in Customise, Build previews and `/preview`. Three templates added through the API show this: **Mandap** (arched photos, scalloped edge), **Kalash** (round photos, double frame, zigzag edge) and **Chowk** (hexagon photos, diamond pattern, square buttons). Function themes keep their own decoration and have no `style`.

### Template API

Templates are data, not code. Each one is a JSON file in the `templates/` folder (format and rules in `templates/README.md`).

| Endpoint | Returns |
| --- | --- |
| `GET /api/templates` | `{ templates, skipped }`: every valid template in order; files that fail validation are listed under `skipped` with the reason |
| `GET /api/templates/:id` | One template, 404 if missing, 422 if the file is invalid |

How it is used: the five built-in files are also imported at build time, so the editor always has them, even offline. On start the editor calls the API and adds any extra template it finds, so dropping a new JSON file into `templates/` shows it in the Templates tab and the Build template step after a refresh. A template with no hand-drawn thumbnail gets one drawn from its own colours. Validation lives in `src/templates.ts`.

The API is read-only. There is no upload or edit endpoint yet, and templates reach production by deploying the files.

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

### Step 4 in detail: invitation links and RSVP

- **Guests & RSVP tab:** Invitation links (one per group, with its events, Copy link, Share on WhatsApp, Preview, Edit, More), Households, Responses, RSVP (reply-by date, status, a question and optional follow-up per event) and Privacy (show only the events on each link, optional password). **Photos & memories** is the second tab.
- **Connected to the RSVP button:** the button on the site (and the RSVP block at the bottom) uses these settings. The reply-by date is shown on the site and the button turns into "RSVP closed" after it. On the live site the button opens a reply form with the questions from step 4. With "Only show the events on each link" on, a guest who opened `?link=<id>` sees only that link's events. Replies are kept in this browser and counted in Responses.
- In Customise, selecting an RSVP button shows Button label, Style (Solid/Outline), Colour, a note with the reply-by date and a **Guests and RSVP settings** button that opens Build step 4.

### Placement, outlines and deleting

- **Drop where you hover:** dragging a new item over a page with free-form items shows a dashed box at the exact spot and slides the items below it down. The item lands there. *In the layout* keeps the shift; *Float above* slides the others back.
- **Which page:** while you drag a new item, a blue badge at the top of the page under the pointer says where it will go, for example "Adding to Event 1 · Welcome party · top of the page". The pointer decides the page and whether the item goes above the first element or after the last. Dropping in the top or bottom margin of a page (or in the gap between pages) keeps it on that page.
- **Outlines:** a dashed outline is drawn around every element, photo and decoration on the pages while you drag a new item, while you move an element, and while the selected element's Position is *Flow with the page*.
- **Deleting gives the space back:** deleting an item that made room (waiting for an answer, or placed *In the layout*) moves the items below it back up and restores the page height. Deleting the item that held a page open at the bottom shrinks the page to fit what is left.

## Interactions

- **Reorder pages:** drag the grip in Structure, or use the arrows. The cover stays first.
- **Reorder elements:** drag rows within a page in Structure, or drag the element on the canvas.
- **Add elements:** tap or drag from the Add tab.
- **Hide and show:** the eye icon on elements, the page Visibility group, and the Edit event modal in Build.
- **Device:** the Desktop and Mobile toggle changes the canvas width.
- **History:** undo and redo use Puck's history.
- **Saving:** autosaved in the browser; a refresh keeps your edits.

## Free placement and animations (per element)

Every element inside a page can be moved, resized and rotated freely, and can have an entrance animation. The handles come from the **react-moveable** library.

- **Select an element, then drag it.** A box with handles appears around it. Drag inside the box to move it anywhere on the page. An element that was in the normal flow becomes a free element the moment you move it, and keeps its current width.
- **Nothing else moves.** The first time you select an element on a page, every element on that page is pinned where it currently is (they all become free elements, and the page keeps its current height; you can change it with "Page height when elements are free"). After that, moving, resizing or rotating one element never changes the others, like in a free-form editor such as Wix. Only the element you clicked is selected. If you want an element to stay in the flow, set its Position to "Flow with the page".
- **Resize.** Drag the left or right handle (or the corner) to change the width. The element's height follows its text.
- **Rotate.** Drag the round handle above the box.
- **Snapping.** While you move or resize, the element snaps (within 6 pixels) to the page's edges and centre lines and to the edges and centres of the other elements on the page. Guide lines and distances are shown.
- **Adding an item.** Every tile in the **Add** tab (library, sketches and the page-element blocks at the bottom) can be tapped or dragged. A tapped item lands at the end of the selected page, in the layout, so you see the result and the new spacing straight away. While you drag an item over a page, a dashed placeholder shows the room it will take (the page grows by the same amount as it will after the drop). A dropped item lands where you drop it. Either way a prompt next to the item asks **In the layout** (keep it, the items around it make room) or **Float above**. Hover **Float above** to mark where it will float (a dashed outline and a faded item; nothing moves until you click). **Delete** removes the item, and it is on the toolbar of every selected item too. Choosing it pins the other items where they then sit, so nothing moves afterwards. On a page whose items are already free-form, a new item first appears in the layout and makes room at once: the items below it move down and the page grows. **In the layout** keeps that. **Float above** gives the room back (the items return and the page shrinks) and puts the item under the lowest one.
- **Decorations.** The template's own decoration (garlands, sketches, the function theme's corner drawing) can be clicked like any item. Drag it, resize it with the corner/edge handles, rotate it, change its opacity or order, or **Delete** it. The edits are saved on that page (`deco` on the page), so other pages and other templates are untouched. **Reset decorations** in the page settings brings the originals back. Decorations, the photo and free items share one stack per page, so Front / Forward / Backward / Back move any of them past any other (decorations start at the bottom).
- **Page margins.** In the page settings, **Margin: top / bottom / left and right** and **Space between photo and text** set the page's margins in pixels. Leave one empty to follow the Spacing setting; 0 means no margin. Free items keep their place when the margins change.
- **Smooth scrolling.** Menu links glide to the page, scrolling is smooth in the editor, and the live preview gently snaps to the top of each page.
- **The page photo.** Click the photo to select it. Drag it, resize it from any corner or edge, rotate it, change its opacity, or delete it. Its spot is saved on the page like a decoration (Reset decorations restores the layout). The text does not reflow when the photo moves.
- **Off the page.** Items can be dragged past the edges of the page, as long as a 40px strip stays on the page so you can still grab them. Whatever is outside the page is cropped on the live site.
- **Dropping on a page border.** While you drag an item, the page under the pointer lights up to its border. An item dropped on the border or in the gap between two pages is moved into the page above it (the first gap, into the first page) and shows the usual In the layout / Float above prompt.
- **Several items and groups.** Shift-click free items (and decorations) to select more than one. One box with handles then moves or rotates them together. **⧉ Group** ties them together: clicking any member afterwards selects the whole group, and **Ungroup** splits it again. Front/Back and Opacity apply to everything selected. You can also **drag a box on an empty part of the page**: everything the box touches is selected (items still in the page flow are pinned in place first, so nothing shifts). A plain click on empty page still selects the page. Clicking another item clears the selection.
- **Every Add item is editable.** Sketches, garlands (marigold, papel picado), monogram, dress code, countdown, map, text and the page-element blocks all work the same way: select, drag, resize, rotate, layer, change opacity, **Delete** (the bin button, or the Delete key). Floating sketches, garlands and maps are drawn at the size of their box; the monogram, dress code, RSVP button and countdown scale with the box width. Making an item taller or wider so that it reaches below the page makes the page taller.
- **Handles.** A selected free item has resize handles on all four sides and corners. The side handles at the top and bottom set a fixed **Free height** (px, 0 = automatic) and the sides set the width. The toolbar follows the visible part of the editor as you scroll, so it never leaves the screen.
- **Toolbar.** A small toolbar floats just under the selected element (above it when there is no room) and hides while you drag. For a free element it has **⇑ Front**, **↑ Forward**, **↓ Backward** and **⇓ Back** (each press moves the item one place up or down the page's single stack of decorations, photo and free items). Every element, free or not, has an **Opacity** slider (5 to 100%). Opacity is also a number field in the right panel.
- **Exact values.** Position (Left %, Top px), Free width (%), Rotate (degrees) and Layer are also number fields in the right panel. You can switch an element back with Position: "Flow with the page".
- **Animation.** None, Fade in, Slide up, Slide in from left or right, Zoom in, Float (loops), Pulse (loops), plus a delay of 0 to 2 seconds. On the live page and in `/preview` it plays when the element scrolls into view. In the editor the element is always visible and the animation replays when you change the setting. Visitors with "reduce motion" turned on see no animation.
- **Break a block into pieces.** Heading, Event details and Cover dates have a **Break into separate pieces** button. A heading becomes a **Small heading** and a **Title**; event details become one **Info line** each for Date, Time, Venue and Dress code. Each piece is its own element. The three pieces are also in the Add tab's block list.

How it works (`src/puck/config.tsx`):

- The `El` wrapper reads `free`, `x`, `y`, `fw`, `rot`, `z`, `anim` and `animDelay`. A free element is drawn into the page's **free layer** (`<div class="free-layer">`, an absolutely positioned layer covering the page), so its position means the same thing in the editor and on the live page. `x` is a percentage of the page width and `y` is pixels from the top of the page.
- `FreeControls` renders the Moveable box for the selected element. When you let go it measures where the element ended up and saves `free`, `x`, `y`, `fw` and `rot` into the Puck data.
- Because the element is drawn outside Puck's own wrappers, pressing on a free element selects it through `FreeControls` instead of Puck's overlay.
- The animation runs on an inner wrapper so it never fights with the element's position and rotation.

**Phones.** On narrow screens (a page narrower than 640px) free elements stop being absolutely positioned and stack below the page's text, so nothing falls off the screen. There are no separate mobile positions yet. The photo is a page setting, so it can't be moved freely.

### Editor and live preview match

- The editor canvas and `/preview` use the same page width (860px, centred; page backgrounds still run edge to edge in the preview). Positions, sizes and text wrapping are therefore identical. Preview pages are no longer stretched to the screen height, so a page is exactly as tall as in the editor.
- Dropping an item: the blue placeholder shows where it will land. The whole page down to its bottom edge is a drop area, so dropping in the empty space under the last element puts it at the end of the page, exactly where the placeholder was.
- **Full width**: select a free item and press **↔ Full width** in its toolbar to stretch it across the whole page (works for every element, including sketches, garlands, countdowns).

## Limits and known gaps

- **No backend.** Everything is in localStorage. Publish, custom domain, collaborators and the "Ask" box are not built. There is no real RSVP or guest storage, and "Manage guests" shows a placeholder message.
- **Templates are files, function themes are code.** New templates are added as JSON in `templates/` (read-only API, no upload). The four function themes are still defined in `src/data.ts`. Templates can't yet include starter pages. The five original thumbnails are hand-drawn SVGs, and the map is a drawn placeholder.
- **Nav links are fixed.** The site header links list the six suggested events and don't follow pages you add, rename or hide.
- **Photo is a page setting**, not a separate element on the canvas.
- **Tone overwrites** hand-edited welcome text on event pages.
- **Classic editor** (`/classic`) keeps its own saved data (`wb-poc-v4`) and is not synced with Puck.
- **AI editing** (a prompt that proposes validated changes, with an offline keyword fallback) is written but turned off in the UI. The route needs `OPENAI_API_KEY` to use Claude.
- **Puck CSS is matched by partial class names** to restyle its header, so a Puck upgrade may need those rules checked.
- **Not tried in a browser by the author:** most Puck screens and the Build flow on Puck data were checked only by type-check and page-load tests. Walk through them and report anything that doesn't update.

Possible next steps:

- [ ] Store templates in a database or CMS, with upload and edit endpoints and starter pages
- [ ] Nav links that follow the pages
- [ ] Backend storage for sites, guests and RSVPs, and a real Publish
- [ ] Remove the classic editor once Puck covers everything
- [ ] Turn the AI editing back on in the UI
- [ ] Export the site as static HTML

## Deleting an item that takes room

When you delete an item that takes room in the layout (a flow item, a free item you placed "In the layout", or the item holding the page open at the bottom), a bar asks what to do:

- **Remove the space too**: the items below move up and the page gets shorter.
- **Keep the space**: only the element goes. A flow item is replaced by an empty Space of the same height; a free item is removed and everything else stays where it is.
- **Cancel**: nothing is deleted.

A floating item that takes no room is deleted straight away. Delete key and the toolbar Delete button behave the same.

## Also added

- Text size (S/M/L slider, 50–300%) in the right panel for every element.
- Mobile keeps the desktop reading order (top-to-bottom, then left-to-right).
- **Space** element: an empty block of a chosen height; add it "In the layout" to make a page taller.
- Invitation links: create (two steps), edit (events with dates, shared-link warning) and send pop-ups; two sample groups only.

## Publishing to your own subdomain (Render)

**What happens on Publish:** the "Preview and publish" pop-up opens (desktop/mobile preview, checklist). "Publish website" sends the site to `/api/publish`, which stores it and returns `https://<slug>.<your domain>`. The pop-up then shows "<names> are live" with Copy link. The top bar shows `● Live`.

**The link** is made from the first names ("Jennifer Lee" + "Ankush Rao" gives `jennifer-and-ankush`) until the couple type their own in Build, step 2. Publishing needs both names.

**How the subdomain reaches the site:** `middleware.ts` looks at the host. `<slug>.<root domain>` is rewritten to `/site/<slug>`, which loads the stored site from `/api/sites/<slug>`. `/i/<id>` on that host is a guest's invitation link (only their events). The root domain still serves the editor.

**Set up on Render**
1. Create the Web Service (Node, `npm run build` / `npm start`). Add a persistent disk, mounted for example at `/var/data`.
2. Environment variables (see `.env.example`): `NEXT_PUBLIC_ROOT_DOMAIN` (your domain, set before the build because it is baked in), `SITES_DIR=/var/data/sites`.
3. Domains, either way:
   - Add the wildcard `*.yourdomain.com` (and the root) as custom domains in Render and point DNS at it. Every published site then works at once. Nothing else is needed.
   - Or set `RENDER_API_KEY` and `RENDER_SERVICE_ID` so each Publish adds that one subdomain through Render's API (the pop-up shows the result; if it fails the site still works at `/site/<slug>`).
4. Local test: `NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000`, then open `http://<slug>.localhost:3000`.

A link belongs to the browser that first published it (a random key is kept there). Another browser publishing the same link gets "already belongs to another website". This is not real login; a real product needs accounts.

## Backgrounds and blocks

**Backgrounds** (select a page, Background): Theme, Colour, **Gradient** (14 presets or two custom colours and an angle), **Pattern** (14 patterns, any base colour, pattern colour and size), **Image** (the art, or your own upload; tint, blur, fixed/parallax) and **Video** (an .mp4 address, with tint). Text colour follows the background automatically.

**Blocks** (Add tab): Image, Video, Button, Divider, Columns, and under "More blocks": Photo gallery, Slideshow, Quote, Schedule, Questions (FAQ), Social links, Embed (maps, Spotify, forms), Music, Hashtag, Card, Callout, Scrolling text, Contact, Gift registry, Icon list, Big numbers. All of them place freely, resize, animate and hide like the other elements. Code: `src/puck/blocks.tsx`, `src/puck/backgrounds.tsx`.

## AI assistant: rebranding and placement

- Needs `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o`) in `.env`. Without a key it falls back to a simple offline keyword mode.
- **Rebrand**: ask for a whole new theme ("make it Harry Potter friendly"). The AI runs `createTheme` (colours, Google font, frame/divider/button style, up to 5 sketch decorations, background pattern), then `setBackground`, rewrites each page's wording (`patchBlock`), renames events (`renamePage`) and adds a few themed blocks. It runs a second "finish this redesign" round automatically when the first reply only changed the look. The whole thing is one Undo.
- The new look is saved in the site data (last 6 custom themes) and appears in each page's Theme dropdown. The header, footer and RSVP follow it, and the header lists the renamed events.
- **Placement**: on free-placed items the AI can move and resize (`placeBlock`: x %, y px, width %, height, rotate, opacity, layer). Values are clamped to the page.
- 19 extra sketch decorations (owl, castle, wand, book, diya, lotus, rings, crown…) are available to the AI and to the Sketch block.
- The AI is told not to quote books, films or songs, and not to attribute quotes to famous people.

## Moodboard

A free-form board at `/moodboard` (React Flow + html-to-image). AI create can make 1 to 4 pictures at once, and Summarise / Suggest read the board as JSON plus a screenshot. Full details (props, API routes, env vars, adding a card type, board `version`) are in [MOODBOARD.md](MOODBOARD.md).

## AI assistant: changing names and the monogram

- The AI is sent the real text of every block (`texts` in the page context), so it can read what is on the site.
- `replaceText` (find, replace) changes a name or word everywhere: titles, eyebrows, welcome text, event names, list items. Example: "Change Ankush to Rajat".
- The header monogram and any Monogram block still showing "A · A" follow the initials of the cover title ("Jennifer & Rajat" gives "J & R").

## Why a published site can show "not published yet"

Published sites are files in `SITES_DIR` on the server. On Render without a persistent disk, that folder is wiped on every deploy, so the link says "This website has not been published yet" even though your browser remembers publishing. Fix: add a Render disk (for example mounted at `/var/data`) and set `SITES_DIR=/var/data/sites` (and `MOODBOARD_DIR=/var/data/moodboard`), then publish again. The editor now checks the server when it opens and shows "Not published" if the copy is gone.

## Saving your work on a database (no login)

By default a draft lives in the browser's `localStorage`, so another browser starts empty. With `MONGODB_URI` set (a MongoDB Atlas free cluster works), the app also saves to the database:

- **Project link.** The first visit makes a long secret token and puts it in the address (`/?projectId=…`). The "Copy project link" button in the top bar copies it. Opening that link in any browser loads the same project: the website, the moodboards (`/moodboard?projectId=…`), and what you published. Only a hash of the token is stored. Anyone who has the link can edit, so treat it like a password.
- **Newest copy wins.** On opening, the server's copy is used if it is newer than the browser's, otherwise the browser's copy is uploaded. Edits are saved about 1.5 seconds after you stop.
- **Published sites and moodboard pictures** are stored in the database too, so they survive redeploys without a Render disk (`SITES_DIR` / `MOODBOARD_DIR` are then not needed).
- **Not synced yet:** RSVP replies given on a published site (still in the guest's browser).
- Collections are created automatically on first use: `projects`, `sites`, `images`.
- **Render has no managed MongoDB.** Create a free cluster on MongoDB Atlas, add a database user, allow network access (0.0.0.0/0 for a POC), copy the connection string, and set it on the Render web service as `MONGODB_URI` (optionally `MONGODB_DB`).
- **Without `MONGODB_URI`** (for example on your own computer) everything is saved as files under `.data/`, as before.

## Scrapbook pieces and the Amalfi scrapbook template

Built from the "Elena and Luca" invitation: a narrow card page with stickers, polaroids, a typed invitation and tap-to-open stickers.

**Template.** *Amalfi scrapbook* (`templates/amalfi.json`, in the Templates tab and the Build template step). Choosing it turns the cover into a narrow card (`Page shape: Narrow card`) and adds the starter pieces: the envelope intro, an opened envelope, the typed invitation card, stickers, two polaroids, three tap stickers, a typed "We can't wait to celebrate in" line, and sunglasses. The couple's own cover names, dates, welcome and countdown stay (the names, dates and welcome are hidden because the card shows them; the countdown moves to the bottom). Choosing another template removes the starter pieces and puts the cover back.

**New elements** (Add tab, all can float, resize, rotate and animate like any element):
- **Stickers:** 14 hand-drawn ones (strawberries, lemons, lemon and grapefruit slices, grapes, spritz, olive branch, scooter, sunglasses, opened envelope, heart, sparkle, flower). Add tab → Stickers. Use animation *Float* or *Pop in* for the bobbing look.
- **Polaroid photo:** your picture or a sample drawing, with a handwritten caption.
- **Invitation card (typed):** scalloped card whose lines type out when it scrolls into view. Empty "names" and "bottom line" follow the cover's names, dates and place.
- **Tap sticker:** a blob, cloud or envelope that opens a sheet. *Show event details* lists **every event page** (date, time, place, dress code) and then your extra rows (travel, dress…); *Open the RSVP form* uses the normal RSVP; *Show a story* shows your text; *Open a link* goes to an address.
- **Envelope intro:** guests see a closed envelope first and tap it. It is a note inside the editor and only covers the page on the real site and in Preview. Typed lines wait for it to open.
- **Heading → "Type it out when it appears"** and the new **Pop in (springy)** animation.

**Page shape: Narrow card.** On a page with this setting, positions scale with the card width, so the collage looks the same on a phone and on a desktop. It is under the page's own settings.

**Templates can carry starter pieces.** A template JSON may have `starter`: `{ "cover": [ {type, props}… ], "coverProps": {…}, "keep": { "Countdown": {…} } }`. See `templates/amalfi.json`.

## The illustrated template family (invitation and garden website)

**Thirteen more templates**, all in the Templates tab and the Build template step: nine invitations (*Royal Rajwada, Temple kalyanam, Haldi & mehndi, Botanical garden, Modern minimal, Boho desert sun, Celestial night, Tropical island, Art deco Gatsby*) and four garden websites (*Tuscan, Santorini, Jaipur, Provence*). Each one is a normal template (colours, type, shapes) plus a `starter` that rebuilds the cover. They live in `templates/inv-*.json` and `templates/garden-*.json` (edit those files directly) and are imported in `src/data.ts`.

**Responsive.** These covers are a 460-unit card (`Page shape: Narrow card`). Positions are percentages of the width and pixels that scale with `--u`, so the layout is the same shape on a 390 px phone and on a wide desktop, where it sits centred. Animations (pop, float, typed text, the opening animation, falling petals) honour *reduce motion*.

**Pieces you can add yourself** (Add tab):
- *Stickers*: about 150, grouped (Italian summer, Indian, Leaves & flowers, Sky, Beach, Art deco, Wedding, Garden). Float them anywhere and give them an animation. Defined in `src/puck/art.ts` (drawings) and `src/puck/scrapbook.tsx`.
- *Invitation card*: shapes wavy, arch, royal, temple, rect, scallop, deco, oval. Colour: a named tint, **Use the template colours** (reads `--card`, `--card-ink`, `--card-line`, `--card-line2`, `--script`, `--bfont` from the template) or your own `#hex` values.
- *Tap sticker*: shapes blob, cloud, envelope, flower, arch, circle, diamond, rect, deco, mandala, leaf. Opens event details (every event page plus extra rows), the RSVP form, a story, or a link.
- *Opening animation*: envelope, palace doors, drawing (kolam or henna), curtain split, rising moon, wave, sunrise. Guests tap it once per visit. It is a note in the editor and the real thing on `/preview`, `/i/…` and published sites.
- *Falling petals, leaves, confetti, stars or bubbles* (live site only).
- *Schedule* items can have a little picture (rings, cocktail, dinner, speeches, cake, music, send-off, travel, home, heart).

**Make your own template.** Design the cover in the editor, then Templates tab → **Save this cover as a template file**. It downloads a `.json` with the colours of the template in use and every free-placed piece. Put it in `templates/` (and import it in `src/data.ts` if the published site needs it, otherwise the API serves it). `templates/README.md` lists the format.

**Ask the AI.** The ✦ AI chat can build one of these: it uses `createTheme` for colours and fonts, then `composePage` to place stickers, the card, tap stickers, the opening animation and petals on the cover with positions and animations. It can also `applyTemplate` any template id above. Try: "make a celestial night invitation for Maya and Dev", "add falling petals and a Kolam opening to the cover".

**Not copied from the reference files.** The garden website is the phone-width layout only (not the three-column desktop version), section backgrounds that were coloured bands (countdown, sign-off) are plain, and the drawings are re-drawn for this app rather than copied pixel for pixel.

## Three kinds of template, and what "add an event" does in each

Templates are grouped in the Templates tab and the Build step (`kind` in the template JSON; worked out when missing):

| Kind | Examples | Adding an event |
| --- | --- | --- |
| **Layouts** | Rajwada, Linen, Mehfil… | A new page (a section on the site and a menu item). |
| **Scrapbook invitations** | Amalfi and the nine `inv-*` templates | No page. The event joins the list in the **Details** tap sticker's sheet (and the RSVP). Event pages stay in the editor so you can edit them, and are hidden on the live site. |
| **Illustrated websites** | the four `garden-*` templates | A new section on the one long page, styled with the template's stickers. |

Each event page has **How this event appears** (its own page / only in the Details list), set automatically from the template when you switch or add an event, and you can change it per event. The new-event form copies the template's colours, layout and decorations (`newEventFor` in `src/puck/site.ts`). Put `"kind": "layout" | "scrapbook" | "website"` in a template file to choose its group.
