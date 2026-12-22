'use client'
import { readImage } from '../../image'
import { MoodboardPicker } from '../../puck/config'

/** A small "add a photo" control for the form: upload a file or pick one from the moodboard. `onPick` gets the picture's address. */
export function PhotoPick({ value, onPick, label = 'Upload a photo', size = 700 }: { value?: string; onPick: (src: string) => void; label?: string; size?: number }) {
  const has = !!value && !value.startsWith('/art/')
  return (
    <div className="pp">
      {has && <img className="pp-img" src={value} alt="" />}
      <div className="pp-btns">
        <label className="btn upload">{has ? 'Change photo' : label}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) onPick(await readImage(f, size)) }} /></label>
        {has && <button type="button" className="btn" onClick={() => onPick('')}>Remove</button>}
      </div>
      <MoodboardPicker onPick={onPick} />
    </div>
  )
}
