# Moodboard (code: src/components/moodboard/)

Free-form board (React Flow `@xyflow/react`, `html-to-image`, both MIT) at **`/moodboard`**.
`/moodboard?view=1` is the read-only view; `?id=sangeet` keeps a separate board per id (stored in the browser as `wb-moodboard-<id>`).

## `<Moodboard />` props
| prop | meaning |
|---|---|
| `initialBoard` | `{ version: 1, nodes, viewport }`. A viewport of 0,0,zoom 1 means "fit everything on open". |
| `onChange(board)` | debounced 600 ms, user edits only (not pan/zoom) |
| `onUploadImage(file) => url` | optional; gets the picture shrunk to 900px (jpeg). The /moodboard page uploads it to the server folder. Without it, pictures stay inline as data URLs |
| `onGenerateImage({prompt, context, brief, palette}) => url` | powers **AI create**; button hidden when missing |
| `onAskAI(board, question, screenshot?) => text` | powers **Summarise board** / **Suggest what's missing**; hidden when missing |
| `brief` | `{ headline, details? }` banner |
| `readOnly` | no toolbar, no editing |
| `ref` / `handleRef` | `getBoardForAI()`, `getBoardScreenshot()`, `exportPng()`, `fitView()` (`handleRef` for `next/dynamic`, which drops `ref`) |

## AI readability
`getBoardForAI()` returns `{ brief, items, groups }` (items sorted top-to-bottom, left-to-right; groups = items within 60px of each other). `getBoardScreenshot()` returns a PNG data URL of the whole board.

## API routes (keys stay on the server)
- `POST /api/moodboard/generate` `{prompt, context[], brief, palette[]}` → `{url}` (data URL). One `generateImage()` function; model `OPENAI_IMAGE_MODEL` (default `gpt-image-2`, then `gpt-image-1`, `dall-e-3`). Without `OPENAI_API_KEY` it returns a mock gradient picture.
- `POST /api/moodboard/ask` `{board, question, screenshot?}` → `{answer}`. One `askModel()` function (`OPENAI_MODEL`, vision). Without a key it returns a plain summary built from the JSON.
- `POST /api/moodboard/upload` (multipart, field `file`) → `{url}`. Pictures only (jpg, png, webp, gif, checked by their first bytes), 8 MB at most. Saved as `<random id>.<ext>` in the folder below.
- `GET /api/moodboard/image/<name>` serves a saved picture (only names this app made).
- AI-created pictures are saved to the same folder by `/api/moodboard/generate`, so the link never expires.
- **Folder:** `MOODBOARD_DIR` (default `.data/moodboard`). On Render, attach a persistent disk and point `MOODBOARD_DIR` at it, otherwise the files are lost on each deploy.
- The board itself (card positions, captions, notes) is still saved in the browser's `localStorage`, but now it holds short picture addresses instead of the pictures. Not built (no accounts in this POC): `GET/PUT /api/boards/:id`. Anyone with a picture's link can open it.

## Add a new card type
1. Add its data type in `types.ts` and a component in `nodes/` (rotate the inner element, not the wrapper; use `useBoard().update(id, patch, true)` to save edits).
2. Register it in `nodeTypes` (module scope) in `Moodboard.tsx`, add a toolbar action, and a branch in `boardForAI.ts`.
3. Allow its `type` in `migrateBoard()`.

## `version`
Saved boards carry `version: 1`. When the shape changes, bump `BOARD_VERSION` and convert old boards in `migrateBoard()` (`types.ts`).

## AI create: several pictures
The AI create box has a 1 to 4 picker. Each picture is a separate `onGenerateImage` call (run in parallel, with a "different angle and composition" hint), and one Undo removes the whole batch.

## Place-specific pictures and using them on the site
- `/api/moodboard/generate` adds a visual direction for the place or tradition it finds in the picture's prompt (then the event brief and board notes): Kerala, Jodhpur, Udaipur, Jaipur, Jaisalmer, Rajasthan, South Indian, Punjabi, Bengali, Gujarati, Goa, Kashmir, Nikah, Maharashtrian (`REGIONS` in the route). Add a line there for a new place. Each picture also gets its own light and framing, so repeats differ.
- Every picture field in the website editor has **Pick from your moodboard**, listing the photos on this project's boards (this browser's boards plus the ones saved with the project).
