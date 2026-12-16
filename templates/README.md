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
