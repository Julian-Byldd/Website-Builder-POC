# Template authoring guide (for people and for AI)

Use this when you are asked to **create a template**, **change an existing one**, or **build one that looks like another**. Template files live in `templates/*.json` and are edited directly (there is no generator script). `templates/README.md` lists every field; this guide says *how to lay a scrapbook template out* and what has gone wrong before.

## 0. Pick the kind first

| `kind` | Files | What it is |
| --- | --- | --- |
| `scrapbook` | `inv-*.json`, `amalfi.json` | One cover "card" with free-placed stickers, a band section and, on desktop, a wide two-column layout. Events are shown in the Details tap sticker and in event cards. |
| `website` | `garden-*.json` | Illustrated cover with Details/Timeline/RSVP blocks below. |
| (no kind) | `mandap`, `kalash`, ... | Colours, type and page layout only (`preset`, `style`, `art`). |

**To make a new scrapbook template, copy the closest `inv-*.json`, then change it.** Never start from an empty file: the coordinates in section 3 are easy to get wrong from scratch.

- Need a cousin of an existing look (new colours, different stickers): copy that file, change `id`, `name`, `blurb`, `swatch`, `vars`, sticker types and colours, keep the geometry.
- Change an existing template: edit its JSON, keep every `starter` marker (section 5), then check phone and desktop (section 7).

## 1. File skeleton (scrapbook)

```jsonc
{
  "kind": "scrapbook",
  "order": 14,                       // sorts the list
  "id": "inv-newlook",               // lowercase, digits, dashes; equals the file name
  "name": "New look", "blurb": "One sentence.", "category": "Playful & illustrated",
  "swatch": ["#f4f6f0", "#2e3b30", "#a8bfa8"],          // at least 3
  "vars": {                                              // all eight required, more allowed
    "--bg": "", "--bg2": "", "--ink": "", "--muted": "", "--accent": "", "--accent-ink": "", "--line": "", "--serif": "'Cormorant Garamond', serif",
    "--script": "...", "--bfont": "...", "--card": "...", "--card-ink": "...", "--card-line": "...", "--card-line2": "...", "--band-a": "...", "--band-b": "..."
  },
  "style": { "photoShape": "rounded", "frame": "none", "divider": "none", "button": "pill", "title": "normal", "pattern": "none" },
  "preset": { "home": { "layout": "text", "align": "center", "spacing": "comfortable", "headingSize": "l" },
              "event": { "layouts": ["top"], "align": "center", "spacing": "comfortable", "headingSize": "m", "bg": "plain" } },
  "starter": {
    "cover": [ /* pieces, section 2 and 3 */ ],
    "coverProps": { "collage": "yes", "wide": "yes", "freeH": 1371, "freeHd": 1428, "align": "center" },
    "keep": { "Countdown": { /* section 4 */ } },
    "opening": { "props": { "sceneKind": "doors|envelope|curtain|draw|...", "sceneMono": "O&J", ... }, "content": [] }
  }
}
```

Fonts in `--serif`, `--script`, `--bfont` must already be loaded by `app/layout.tsx`.

## 2. Pieces

Each entry of `starter.cover` is `{ "type": "<Block>", "props": { ... } }`.

- Every piece carries `"free": "yes"`, `"starter": "<template id>"` and `x`, `y`, `fw`, `rot`, `z`, `anim`, `animDelay`, `align`.
- Types in use: sticker blocks `Sticker*` (artwork), `InviteCard`, `Heading`, `Text`, `Callout`, `TapSticker`, `Polaroid`, `Particles`, `ReplayButton`, `Countdown` (via `keep`). List the stickers available with `Grep "Sticker[A-Z]\w+" src/puck/scrapbook.tsx`; do not invent a sticker name, an unknown type is dropped.
- `TapSticker` props: `action` is `details` | `rsvp` | `story` | `link`; `shape`, `tint`, `cardColor`, `inkColor`, `title`, `small`.
- Typed text on the band uses `Heading` with `typed: "yes"` and an explicit `textSize` (80 is the normal band size; Royal uses 82). Without it, long headings wrap into the countdown on phones.

## 3. Geometry (the part that goes wrong)

The cover is a **460 wide card**. `x` and `fw` are **percentages of the width**, `y` and `freeH` are **pixels on that 460 card** (they scale with the page on phones). A wide page (`"wide": "yes"`) shows the same pieces on phones and, from 700px up, a second geometry.

**The saved piece holds MOBILE geometry. Desktop differences go in `d`.**

```jsonc
"props": { "x": 4, "y": 331, "fw": 16, "d": { "x": 4.7, "fw": 6.7, "y": 320 } }
```

- Desktop is a 1280-wide canvas drawn as two columns: **left half (x 2-45)** is the card and artwork, **right half (x 48-98)** is text, event cards, tap stickers, countdown and bands.
- Anything missing in `d` falls back to the mobile value. So a piece with only mobile numbers stays in the same percentage place on desktop and is usually wrong there: give every piece a `d`.
- `freeH` = card height on phone, `freeHd` = height on desktop. Both must be tall enough for the lowest piece (`y` + its height) or it is cut off.
- Do not store desktop numbers in the main props and mobile in `d`. The editor and the repair code assume the other way round, and swapping them put countdowns outside their bands before.

### Desktop-only pieces

The headline, dates line, story and event cards exist only on desktop (the phone shows the card). Mark them:

```jsonc
"show": "no", "d": { "show": "yes", "x": 48, "y": 40, "fw": 50 }
```

Mobile coordinates for these are placeholders (`x:5, y:0, fw:40`) and are never seen.

### Bands and the countdown

The two coloured bands (`StickerBandA` / `StickerBandB`) hold a heading (`We say I do in`, `With love`) and, in the second-last band, the countdown. The countdown must sit **inside** the second-last rectangle on phone **and** desktop:

- Countdown mobile `x:10, fw:80`, `y` inside the band; desktop in `keep.Countdown.d`.
- Place it relative to the band: heading band `y`, countdown `y` roughly band `y` + 40-70, and check the heading doesn't reach it. Band heading `textSize` ~80.
- The text of a band heading is template text; never bind it to the couple's names.

### Event cards (4 or 5 per template)

`Callout` pieces with `bind: "ev"`, `bindIndex: 0..n`, desktop `fw: 24`, `x` 48 and 74 (two columns), rows **92 apart** (`y` 345, 437, 529...). The CSS gives every card the same fixed height (84) and trims text to two lines, so keep the 92 pitch. Cards for events the couple doesn't have are hidden automatically.

## 4. `keep`

`keep.Countdown` is merged into the project's own Countdown when a template is applied or the project is repaired. It holds the countdown geometry (`x, y, fw, z`, colours `inkColor`, `variant`, and `d`). Put the geometry here, not in `cover`.

## 5. Making text follow the couple's form values

Sample text on the template must change when the couple fills the form. Add:

```jsonc
"bind": "names", "bindField": "title", "bindSample": "Olivia & James"
```

`bindSample` must equal the field's current text. The value is shown from the form until the couple edits that piece (then the sample no longer matches and their own text is kept).

| `bind` | Fills | Typical field |
| --- | --- | --- |
| `names` | "A & B" | `title` |
| `namesPlus` | "A + B" | `title` |
| `mono` | `— A · B —` initials | `eyebrow` |
| `line` | date range + venue | `title` |
| `venue` | venue | `intro` of Details, or a text |
| `story` | the cover Welcome text | `text` |
| `ev` | event name, and date · time · venue as the text; set `bindIndex` | `title` |

Also: opening monograms (`sceneMono`) follow the form initials automatically when they look like `A ❦ A`, `O&J`, `I · T`.

`"starter": "<template id>"` on every piece marks it as the template's own. The repair code matches by **type and text**, so do not rename a template piece's sample text without also changing `bindSample`, and keep sample text unique per piece type.

## 6. Create / modify / clone, step by step

**Create (new look):**
1. Copy the closest `inv-*.json` to `templates/<new-id>.json`.
2. Change identity (`id`, `name`, `blurb`, `order`, `swatch`), `vars`, `style`.
3. Swap sticker types and colours; keep each piece's `x/y/fw` and `d` unless the art is a different shape.
4. Set `bindSample` to the new sample text wherever you changed a bound text.
5. Set `opening.props` colours and `sceneMono`.
6. Check section 7.

**Modify an existing one:** edit that file only. After a geometry change update **both** mobile props and `d`, and adjust `freeH`/`freeHd`. Existing projects pick up band, countdown and binding changes through the repair (`migrateCountdown` in `src/puck/site.ts`); if you add a **new** kind of repair, bump `CD_VER`.

**Clone by reference ("make one like Botanical but ocean"):** treat the reference as the layout and change only identity, colours and artwork.

**Asking the in-app AI chat** (`app/api/ai/route.ts`): it can only apply existing templates (`applyTemplate`) and edit pieces. Creating a new template file is done in the repo, with this guide.

## 7. Check before you finish

1. `GET /api/templates` lists the file and `skipped` doesn't mention it.
2. `npx tsc --noEmit` is clean.
3. Look at `/preview` on a **390px** and a **1280px** wide window, with long names, 4+ events and a long venue:
   - nothing overlaps or is cut off; no desktop-only text on the phone;
   - countdown is inside its band at both widths;
   - heading in the band does not run into the countdown;
   - names, dates, venue, story and event cards show the **form values**, not the sample text;
   - event cards are the same size.
4. In the editor, the Build live preview on the right shows the same values as `/preview`.
5. Switch from another template to this one, and back: the countdown must stay in its band.

## 8. Mistakes already made

- Countdown outside its band after switching template: geometry saved in the wrong form. Always keep mobile in the main props and desktop in `d`.
- Couple's names written over every template heading: only touch pieces without `starter`.
- Desktop text visible on phones: forgot `show: "no"` with `d.show: "yes"`.
- Pixel font sizes not scaling on phones: use `textSize`, not fixed sizes.
- Look-alike results: sticker names copied from another template; check the new template's art really matches its theme.
- Sample values stuck: a bound text with `bindSample` different from the text.

## Flow-style (long page) templates, e.g. `watercolour.json`

Set these in `starter` to build a full-width, scrolling site instead of one-screen sections:

- `flow: true` – sections are not zoomed to one screen; the nav/footer pick up the template's look.
- `menu: "pages"` – nav lists Home plus the template's own pages instead of one link per event.
- `pages: [{ name, place: "before"|"after", props, content }]` – extra info pages (not events). They are removed again when the template is switched away.
- `eventArt: { keyword: "/art/file.svg" }` – picks art for each event by matching the keyword in the event name/id. User-chosen photos are never replaced.
- Journal blocks: `Hero`, `SaveDate`, `Story`, `Couple`, `Roster`, `Facts`, `Credits`, `Picture`, `Gallery`, `Hashtag` (`src/puck/journal.tsx`).
- Form binding: a block prop can use `binds: [{ bind, field, sample }]`. Extra bind kinds: `range`, `love`, `hashtag`. Story fields (chapters, years, bios, hashtag) come from the "Your story" card in Build and live in `root.props.extra.story`; a field left empty keeps the template's sample text.
- Art lives in `public/art/` as self-contained SVG; show it with `width:100%; height:auto`.

## How the chat makes a new website template

"Create a template for a Jodhpur wedding" calls `app/api/ai/template/route.ts`, which hands new templates to `src/server/themeMaker.ts`:

1. **Theme** (AI, sees the reference photos): place, landmark, plants, and one colour for each job. Prompt: `THEME_SYSTEM`.
2. **Pictures** (code): `src/server/sceneKit.ts` draws the whole set from that choice. To add a landmark, add it to `LANDMARKS` and draw it 620 wide with its foot at y=0.
   The same file draws the stickers beside the headings (`STICKER_ART`).
3. **Words** (AI): one entry per text. Prompt: `WORDS_SYSTEM`. Hotels, prices and phone numbers are placeholders set in code.
4. **Check** (code): leftovers of the old place (`OLD_PLACE`), invented numbers and missing texts go back once, then become a placeholder. Colours are darkened until readable.

Sample words shown when a block leaves a setting out live in `src/puck/journalDefaults.ts`. The long-page styling applies to every template with `starter.flow` (`[data-flow='yes']`), not to one template id.

### Photos

When the person adds photos (or names a place the drawing kit cannot show), `src/server/scenePainter.ts` repaints nine pictures with the OpenAI image model: the drawing gives the layout and style, the photo gives the real place and decor, and the finished hero keeps the rest consistent. Anything that fails keeps its drawing. Settings: `OPENAI_ART` (off = drawings only), `OPENAI_ART_MODEL`, `OPENAI_ART_QUALITY`.
