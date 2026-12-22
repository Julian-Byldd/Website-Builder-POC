/** Fonts the AI (and templates) may choose for a themed website. Loaded from Google Fonts in the layout. */
export const THEME_FONTS: Record<string, string> = {
  'Cinzel': 'serif', 'Cinzel Decorative': 'serif', 'IM Fell English': 'serif', 'MedievalSharp': 'serif', 'Uncial Antiqua': 'serif', 'Almendra': 'serif', 'Cardo': 'serif', 'EB Garamond': 'serif',
  'Playfair Display': 'serif', 'Noto Serif Devanagari': 'serif', 'Cormorant Garamond': 'serif', 'DM Serif Display': 'serif', 'Lora': 'serif', 'Merriweather': 'serif', 'Marcellus': 'serif', 'Philosopher': 'serif', 'Yeseva One': 'serif',
  'Italiana': 'serif', 'Limelight': 'serif', 'Rye': 'serif', 'Fredericka the Great': 'serif', 'Rozha One': 'serif', 'Abril Fatface': 'serif', 'Poiret One': 'sans-serif',
  'Great Vibes': 'cursive', 'Dancing Script': 'cursive', 'Satisfy': 'cursive', 'Sacramento': 'cursive', 'Tangerine': 'cursive', 'Pacifico': 'cursive', 'Lobster': 'cursive', 'Caveat': 'cursive', 'Kalam': 'cursive',
  'Amatic SC': 'sans-serif', 'Bebas Neue': 'sans-serif', 'Josefin Sans': 'sans-serif', 'Montserrat': 'sans-serif', 'Righteous': 'sans-serif', 'Orbitron': 'sans-serif', 'Bungee': 'sans-serif', 'Monoton': 'sans-serif',
  'Special Elite': 'monospace', 'Courier Prime': 'monospace', 'Press Start 2P': 'monospace', 'Creepster': 'cursive', 'Tillana': 'cursive', 'Yatra One': 'serif', 'La Belle Aurore': 'cursive', 'Parisienne': 'cursive',
}
export const fontStack = (name: string) => `'${name}', ${THEME_FONTS[name] === 'serif' ? 'Georgia, serif' : THEME_FONTS[name] ?? 'serif'}`
export const fontsHref = () => `https://fonts.googleapis.com/css2?${Object.keys(THEME_FONTS).map((f) => `family=${f.replace(/ /g, '+')}`).join('&')}&display=swap`
