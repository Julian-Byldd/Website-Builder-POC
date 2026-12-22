# Templates

One JSON file per whole-site template. The editor loads them from `GET /api/templates`, so a new file here appears in the Templates tab and the Build template step after a refresh. No code change is needed.

```json
{
  "order": 6,
  "id": "my-template",
  "name": "My template",
  "blurb": "One sentence shown on the card.",
  "category": "Modern & minimal",
  "swatch": ["#101820", "#f2aa4c", "#ffffff"],
  "vars": {
    "--bg": "#101820", "--bg2": "#0a1118", "--ink": "#ffffff", "--muted": "#9aa5b1",
    "--accent": "#f2aa4c", "--accent-ink": "#101820", "--line": "rgba(242,170,76,.5)",
    "--serif": "'DM Sans', sans-serif"
  },
  "style": { "photoShape": "arch", "frame": "double", "divider": "scallop", "button": "pill", "title": "italic", "pattern": "dots" },
  "preset": {
    "home":  { "layout": "text", "align": "center", "spacing": "airy", "headingSize": "l" },
    "event": { "layouts": ["top"], "align": "center", "spacing": "airy", "headingSize": "l", "bg": "plain" }
  }
}
```

Rules (checked by `src/templates.ts`; an invalid file is skipped and listed under `skipped` in the API response):

- `id`: lowercase letters, numbers and dashes. It must match the file name if you want `GET /api/templates/<id>` to find it.
- `name`, `blurb`, `category`, at least 3 `swatch` colours, and all eight `vars` are required.
- `preset` is optional. Without it, the template changes colours and type only. With it, it also sets the page layouts. `layout` is one of right, left, top, behind, text; `event.layouts` is a list the pages cycle through.
- Fonts in `--serif` must be loaded by the app (`app/layout.tsx` loads Cormorant Garamond, Playfair Display, DM Sans and Inter).
- `order` sorts the list.

## Shapes and ornaments (`style`, optional)

Every option is optional. Anything left out uses the plain default.

| Option | Choices | Effect |
| --- | --- | --- |
| `photoShape` | rect, rounded, arch, circle, oval, hex | Shape of the photo |
| `frame` | none, line, double, arch | Border drawn inside each page (`arch` has a rounded top) |
| `divider` | none, scallop, zigzag, line | Decorative edge along the bottom of each page |
| `button` | pill, rounded, square | Shape of the RSVP button |
| `title` | normal, uppercase, italic | Heading style |
| `pattern` | none, dots, diamonds, lines | Background pattern (when the page background is Theme) |

Colours for these come from `vars`, so a template stays consistent. Examples: `mandap.json` (arch), `kalash.json` (circle), `chowk.json` (hexagon and diamonds).

## Artwork (`art`, optional)

Artwork that belongs to the template. Pages don't have a setting for it, so it changes only when the template changes.

```json
"art": {
  "background": { "image": "mandala", "opacity": 0.1 },
  "decor": [
    { "kind": "garland", "variant": "marigold", "position": "top" },
    { "kind": "sketch", "variant": "paisley", "position": "bottom-right" }
  ]
}
```

| Field | Values | Notes |
|---|---|---|
| `background.image` | arch, sea, mandala, marigold | A faint picture behind the page. Shown only while the page's Background is "Theme". |
| `background.opacity` | 0 to 1 | Default 0.14 |
| `decor[].kind` | garland, sketch | At most 4 items |
| `decor[].variant` | garland: marigold, papel. sketch: cactus, marigold, paisley, moon, mandap, chandelier | |
| `decor[].position` | top, bottom, top-left, top-right, bottom-left, bottom-right | `top` and `bottom` run full width |

A template with an invalid `art` block is skipped by the API with the reason, like any other invalid field.

## Starter pieces (`starter`, optional)

```json
"starter": {
  "cover": [ { "type": "InviteCard", "props": { "free": "yes", "x": 17, "y": 64, "fw": 66, "rot": 0, "z": 3, "anim": "pop", "shape": "royal", "tint": "theme" } } ],
  "coverProps": { "collage": "yes", "freeH": 1500, "align": "center" },
  "keep": { "Countdown": { "free": "yes", "x": 10, "y": 1300, "fw": 80 } }
}
```

`cover` is the list of blocks added to the cover (type = the block name, e.g. `StickerMoon`, `TapSticker`, `Heading`, `EnvelopeIntro`, `Particles`). Free pieces use `x` and `fw` as percentages of the page width and `y` as pixels on a 460 px wide card. Extra variables such as `--card`, `--card-ink`, `--card-line`, `--card-line2`, `--script` are allowed (they must start with `--`). `templates/inv-*.json` and `templates/garden-*.json` are plain JSON files, edited directly. The editor can write one for you: Templates tab → *Save this cover as a template file*.


### Opening page (`starter.opening`, optional)

A page of its own that guests see first and tap to open the site (the letter in `amalfi`). It is laid out like the cover: a narrow card with freely placed pieces, edited in Customise as the first page ("Opening page").

```json
"opening": {
  "props": { "collage": "yes", "freeH": 560, "align": "center" },
  "content": [
    { "type": "Heading", "props": { "free": "yes", "x": 5, "y": 60, "fw": 90, "eyebrow": "Special delivery from", "title": "Elena + Luca", "size": "l", "fontMode": "script" } },
    { "type": "EnvelopeButton", "props": { "free": "yes", "x": 17, "y": 210, "fw": 66, "tint": "blue" } },
    { "type": "Text", "props": { "free": "yes", "x": 10, "y": 470, "fw": 80, "text": "Tap the envelope to open" } }
  ]
}
```

`EnvelopeButton` is the envelope that opens when the page is tapped. A template with `opening` replaces the old opening page; one without it removes it. The older `EnvelopeIntro` block on the cover still works for the animated intros (doors, curtain, kolam...) of the `inv-*` templates. A site that still has an `EnvelopeIntro` envelope on its cover is turned into an opening page when it is opened in the editor.

## The reference folder

`templates/reference/` holds templates that are **not offered** in the template pickers any more. They stay in the app so projects that already use one still open, and the AI looks at them as examples when it designs a new look or template (`/api/ai` and `/api/ai/template` read both folders). To show one again, move its file back into `templates/` and add its id to `SHOWN` in `src/data.ts`.
