import { NextResponse } from 'next/server'
import { saveImage } from '../../../../src/server/moodboardFiles'

export const runtime = 'nodejs'
export const maxDuration = 120

const hex = (s: unknown) => (typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s) ? s : '')

/** The one place that calls an image provider. Returns a data URL (never expires). Mock picture when there is no key. */
async function generateImage(prompt: string, palette: string[]): Promise<string> {
  const key = process.env.OPENAI_API_KEY
  if (!key) return mockImage(prompt, palette)
  const models = [...new Set([process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2', 'gpt-image-1', 'dall-e-3'])]
  let lastErr = ''
  for (const model of models) {
    const body: Record<string, unknown> = { model, prompt, n: 1, size: '1024x1024' }
    if (model.startsWith('gpt-image')) body.quality = 'medium'
    const r = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(body),
    })
    const j = await r.json().catch(() => ({}))
    if (r.ok && j?.data?.[0]?.b64_json) return `data:image/png;base64,${j.data[0].b64_json}`
    if (r.ok && j?.data?.[0]?.url) {
      const img = await fetch(j.data[0].url); const buf = Buffer.from(await img.arrayBuffer())
      return `data:image/png;base64,${buf.toString('base64')}`
    }
    lastErr = `${model}: ${j?.error?.message || r.status}`
  }
  throw new Error(lastErr)
}

function mockImage(prompt: string, palette: string[]): string {
  const cols = palette.length >= 2 ? palette : ['#E9892F', '#F2C94C', '#B9CF8E']
  const esc = prompt.replace(/[<>&"]/g, '').slice(0, 40)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cols[0]}"/><stop offset="1" stop-color="${cols[1 % cols.length]}"/></linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/><circle cx="560" cy="300" r="140" fill="${cols[2 % cols.length]}" opacity=".55"/><text x="40" y="940" font-family="Georgia" font-size="40" fill="#fff" opacity=".9">${esc}</text></svg>`
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
}

/**
 * Each place or tradition has its own look, so "Kerala", "Jodhpur" and "Rajasthan" give clearly different pictures instead of one generic Indian wedding.
 * The first matching entry is added to the prompt (the picture's own prompt is checked first, then the event brief and board notes).
 */
const REGIONS: { re: RegExp; look: string; scenes: string[] }[] = [
  { re: /assam|axom|bihu|guwahati|brahmaputra|majuli|mekhela|northeast|north east|north-east|manipur|meghalaya|nagaland|tripura|mizoram|sikkim|arunachal|shillong/i,
    look: 'Assamese / North-East India look: palette: muga-silk golden yellow, cream and white with red borders, bell-metal brass, deep tea-garden green, brown bamboo; the bride in a cream or golden muga or pat silk mekhela sador with red motifs and traditional gold jewellery (junbiri, gamkharu, dhol biri, jhumka), the groom in a dhoti, kurta and a red-and-white gamosa scarf, a bamboo and cane mandap with a thatched roof, jaapi (conical bamboo hat) decor, a brass xorai and bell-metal plates, betel nut (tamul-paan), banana leaves and stems, the Brahmaputra river or tea gardens or green paddy fields behind, Bihu dancers with dhol, pepa and gogona, soft misty green light. Nothing Rajasthani or South Indian: no marigold-covered mandap, no heavy red lehenga',
    scenes: ['the bride and groom in a bamboo-and-cane mandap exchanging gamosa during the ceremony', 'Bihu dancers in mekhela sador and gamosa with dhol and pepa on a green tea-estate lawn', 'a Juran diya ceremony with elders blessing the bride with a brass xorai, betel nut and a traditional dhoti-clad family', 'a river-side portrait of the couple on a Brahmaputra boat at dusk in muga silk', 'the traditional feast served on banana leaves and bell-metal plates with pitika and tenga']},
  { re: /ker[ae]la|malayali|kochi|cochin|alleppey|alappuzha|munnar|kasavu|thrissur|kovalam|backwater|guruvayur|onam/i,
    look: 'Kerala look: palette: fresh greens, off-white and antique gold, warm brown wood, jasmine white; lush tropical green, coconut palms, still backwaters with a kettuvallam houseboat, laterite and tiled-roof nalukettu or temple architecture, brass nilavilakku oil lamps, a banana-leaf sadhya, jasmine strings, the bride in an off-white and gold kasavu saree with temple jewellery and jasmine in her hair, the groom in a mundu and angavastram, a nadaswaram and chenda drum ensemble, soft humid green light. No desert, no palaces, no heavy red lehenga, no haldi-yellow party',
    scenes: ['the couple exchanging garlands (varamala) and the groom tying the thaali at a Guruvayur-style temple mandapam with nilavilakku lamps', 'a bride in a kasavu saree arriving by a decorated houseboat on the backwaters at sunrise', 'a wedding sadhya served on banana leaves with guests seated in rows in mundu and kasavu', 'chenda melam drummers and nadaswaram players leading the groom, with caparisoned elephants and palm trees behind', 'a Thiruvathira group of women in kasavu sarees dancing around a brass nilavilakku with jasmine']},
  { re: /odia|odisha|puri|bhubaneswar|konark|cuttack|jagannath/i,
    look: 'Odia look: palette: temple-sandstone ochre, red and white, sambalpuri ikat colours (maroon, indigo, white), gold; a bride in a red and white or maroon Sambalpuri ikat / Bomkai saree with silver filigree (tarakasi) jewellery, the groom in a dhoti and a sola topor, Odishan Kalinga temple architecture with carved stone, pattachitra painted decor, chhauka and conch shells',
    scenes: ['the bride in a Sambalpuri silk saree under a carved-stone Kalinga temple porch with the groom in sola topor headgear', 'a pattachitra-painted mandap with brass lamps and a sacred fire']},
  { re: /bihar|bhojpuri|patna|mithila|madhubani|jharkhand|purvanchal/i,
    look: 'Bihari / Mithila look: palette: yellow, red and green with white and black Madhubani line art; Madhubani painting on the walls and floor (aripan), a bride in a red and yellow silk saree with a sindoor mark, groom in a dhoti-kurta with a mauryaa headgear, clay diyas and kalash, bamboo and mango leaf decor, village courtyard, folk singers with dholak',
    scenes: ['a courtyard wedding with Madhubani-painted walls, the bride in red and yellow with a mauryaa-wearing groom', 'women singing wedding folk songs with dholak in a village courtyard decorated with aripan']},
  { re: /jodhpur|blue city|mehrangarh|umaid/i,
    look: 'Jodhpur look: palette: indigo and sky blue walls against terracotta and sandstone, with bright turban pinks and yellows; the blue-washed houses of the old Blue City, the vast Mehrangarh fort walls above, carved red-sandstone jharokha windows, Umaid Bhawan palace marble, bandhani and leheriya fabrics, turbans (safas) in bright colours, brass and mirrored detail, warm dry golden light; blues and sandstone dominate',
    scenes: ['a groom in a pink safa on a white horse in a baraat through the blue lanes with Mehrangarh fort above', 'a bride in a bandhani dupatta on a sandstone jharokha balcony over the blue rooftops', 'a sangeet in the Mehrangarh-style courtyard with leheriya turbans and folk musicians']},
  { re: /udaipur|lake palace|pichola|city palace/i,
    look: 'Udaipur look: palette: ivory, white marble, blush pink and soft gold, lake-blue reflections; white marble palaces reflected in Lake Pichola, boat arrivals at sunset, arched courtyards, floating candles and floral rangoli, pastel pink and ivory florals, soft golden hour glow',
    scenes: ['a couple arriving by decorated boat across Lake Pichola towards a marble palace at sunset', 'a candlelit marble courtyard dinner with pastel florals']},
  { re: /jaisalmer|thar|desert|camel|dune|sam sand/i,
    look: 'Thar desert look: palette: sand gold, burnt orange, ochre, deep twilight purple and bonfire red; golden sand dunes at sunset, camel procession, honey-coloured sandstone fort, tented desert camp with lanterns and bonfire, folk musicians (kalbelia dancers, manganiyar), rich ochre and sand tones',
    scenes: ['the groom arriving on a decorated camel across the dunes at sunset', 'a bonfire sangeet at a luxury desert tent camp with kalbelia dancers and manganiyar singers']},
  { re: /jaipur|amer|amber fort|pink city|hawa mahal/i,
    look: 'Jaipur look: palette: rose pink sandstone, terracotta, turquoise and marigold orange; pink sandstone Pink City architecture, Amer fort ramparts, Hawa Mahal lattice windows, block-print textiles, elephants and decorated horses for the baraat, marigold and rose petals',
    scenes: ['a baraat with a caparisoned elephant and horse in front of Amer fort', 'a bride in a block-print lehenga beside the Hawa Mahal lattice windows', 'a mehndi lunch on a pink-sandstone terrace with block-print cushions']},
  { re: /rajasthan|rajasthani|rajput|marwar|marwari|haveli|mewar|pushkar|bikaner/i,
    look: 'Rajasthani look: palette: magenta, saffron, emerald green and antique gold on warm stone; ornate painted havelis and fort courtyards, a baraat with a groom on a decorated horse, rich jewel tones (magenta, saffron, emerald), gota-patti and zardozi, a bride in a heavy lehenga with borla and nath, men in embroidered sherwanis and safas, folk dancers, brass lamps and marigold canopies',
    scenes: ['a haveli courtyard wedding with a bride in magenta and gold, the groom in a safa and sword', 'ghoomar dancers in jewel-tone ghagras in a fort courtyard', 'the groom on a decorated mare at the head of a baraat with dhol players']},
  { re: /tamil|chennai|madurai|kalyanam|temple wedding|south indian|karnataka|andhra|telugu|bangalore|mysore|pondicherry/i,
    look: 'South Indian look: palette: temple gold, silk maroon and green, white jasmine, warm granite grey; a temple mandapam with carved granite pillars, a bride in a Kanjeevaram silk saree with temple jewellery, groom in a silk veshti, banana trees tied to the entrance, jasmine and marigold garlands, kolam rangoli, brass vessels and a sacred fire, bright morning light',
    scenes: ['the bride in a nine-yard Kanjeevaram saree on a swing (oonjal) with women singing, in a granite-pillared temple hall', 'the groom tying the mangalsutra in front of a sacred fire with nadaswaram players', 'a feast on banana leaves in a temple hall']},
  { re: /punjab|sikh|anand karaj|gurdwara|bhangra|amritsar|chandigarh|ludhiana/i,
    look: 'Punjabi look: palette: bold red, mustard yellow, bright turquoise and pink; vivid colours, phulkari embroidery, dhol drummers and bhangra dancing, the groom in a turban with a kalgi, the bride in a red and gold chooda, mustard fields or a gurdwara, high-energy joyful crowd, lots of movement',
    scenes: ['a milni with a dhol and turbaned men embracing in front of a gurdwara', 'bhangra on a mustard-field farm wedding with phulkari dupattas', 'the bride in red chooda and kaleere being led by her brothers']},
  { re: /bengal|kolkata|bengali|durga|shubho/i,
    look: 'Bengali look: palette: red and white, vermilion, brass gold, terracotta; a red-bordered white Banarasi saree, the bride in sola topor headgear with sandalwood paste (chandan) dots on her forehead, conch shells and ululation, alpona floor art, terracotta and banyan leaf details, traditional dhoti-panjabi groom',
    scenes: ['the bride carried on a wooden plank (pidi) by her brothers with betel leaves over her face in the shubho drishti ritual', 'women blowing conch shells and ululating in red-bordered white sarees', 'alpona floor art and a sola-topor-wearing couple in a North Kolkata courtyard']},
  { re: /gujarat|gujarati|garba|ahmedabad|kutch/i,
    look: 'Gujarati look: palette: electric pink, turquoise, yellow, mirror-work silver; colourful bandhani and mirror-work chaniya choli, garba and dandiya circles, swings (hindola), vibrant yellow and orange haldi, Kutchi embroidery',
    scenes: ['a huge garba circle with dancers in mirror-work chaniya choli', 'the bride in a red-and-white Gharchola saree at a hindola swing']},
  { re: /goa|goan|beach|konkan/i,
    look: 'Goa look: palette: sea blue, white wash, sand beige, coral sunset; a barefoot beach ceremony at sunset, whitewashed Portuguese-era church or villa, palm trees, light linen outfits, shell and driftwood decor, sea breeze, relaxed bohemian feel',
    scenes: ['a barefoot beach ceremony at sunset with a driftwood arch', 'a whitewashed Portuguese chapel wedding with linen outfits']},
  { re: /kashmir|srinagar|dal lake|shikara/i,
    look: 'Kashmir look: palette: snow white, deep forest green, saffron, tulip red, misty blue; a shikara on Dal Lake, snow-capped mountains, chinar trees, pheran and pashmina shawls, tulip fields, wazwan feast, crisp cool light',
    scenes: ['a couple on a shikara on Dal Lake wrapped in pashmina with mountains behind', 'a wazwan feast served on a traditional copper platter (traem) beside chinar trees']},
  { re: /hyderabad|nikah|muslim|mehfil|lucknow|awadhi/i,
    look: 'Nikah look: palette: emerald, pastel blush, ivory and soft gold; an elegant mehfil with Mughal arches, pastel and emerald tones, rose and jasmine decor, sharara and sherwani, attar and brass utensils, calligraphy-free styling',
    scenes: ['a nikah ceremony in an arched Mughal-style hall with the bride in an emerald sharara', 'a qawwali mehfil with rose petals and brass lanterns']},
  { re: /maharashtra|marathi|pune|nauvari|mumbai|konkani/i,
    look: 'Maharashtrian look: palette: emerald green, gold, pearl white, saffron; a nine-yard nauvari saree in green and gold, nath nose ring, mundavalya pearl strings on the forehead, the groom in a dhoti and pheta turban, lagna mandap with banana stems',
    scenes: ['the antarpat ceremony: the couple facing each other behind a held-up cloth, with mundavalya pearls and a pheta', 'a lagna mandap with banana stems and a bride in a green nauvari']},
]
const LIGHTS = ['soft early-morning light', 'warm golden-hour backlight', 'bright open midday shade', 'lantern-lit dusk', 'overcast pastel light', 'dramatic blue-hour sky']
const FRAMES = ['wide establishing shot', 'tight candid detail shot', 'medium portrait', 'overhead flat-lay', 'low-angle shot', 'through-the-crowd documentary shot']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

export async function POST(req: Request) {
  let b: { prompt?: string; context?: unknown; brief?: { headline?: string; details?: string }; palette?: unknown }
  try { b = await req.json() } catch { return NextResponse.json({ error: 'Bad request.' }, { status: 400 }) }
  const prompt = String(b.prompt ?? '').trim().slice(0, 400)
  if (!prompt) return NextResponse.json({ error: 'Describe the picture first.' }, { status: 400 })
  const ctx0 = (Array.isArray(b.context) ? b.context : []).map((c) => String(c).slice(0, 200)).filter(Boolean).slice(0, 8)
  const palette = (Array.isArray(b.palette) ? b.palette : []).map(hex).filter(Boolean).slice(0, 8)
  const own = REGIONS.find((r) => r.re.test(prompt))
  // A short, specific prompt ("assamese wedding") is the whole brief even when no place above matches: the event brief and board notes would turn it into the same haldi scene as every other picture
  const specific = !!own || prompt.split(/\s+/).length <= 8
  // When the picture's own prompt names a place, that place is the whole brief: the board's other captions, event text and colours would
  // pull it towards the other pictures (a "Kerala" picture came out as Jodhpur because a "jodhpur wedding" caption was in the notes).
  const context = specific ? [] : ctx0.filter((c) => !REGIONS.some((r) => r.re.test(c)))
  const brief = specific ? undefined : b.brief
  const region = own ?? REGIONS.find((r) => r.re.test(`${brief?.headline ?? ''} ${brief?.details ?? ''}`))
  // an explicit "(picture 2 of 3...)" request keeps its own angle; otherwise each picture gets its own light and framing
  const varied = /picture \d+ of \d+/.test(prompt) ? '' : `Light: ${pick(LIGHTS)}. Framing: ${pick(FRAMES)}.`
  const EVENT_WORDS = /haldi|mehndi|mehendi|sangeet|baraat|reception|ceremony|pheras?|nikah|engagement|vidaai|portrait|decor|mandap|food|feast|dance/i
  const scene = region && !EVENT_WORDS.test(prompt) ? pick(region.scenes) : ''
  const full = [
    region ? `PLACE AND CULTURE (most important, it decides the setting, architecture, clothing, rituals, flowers and colours): ${region.look}. The picture must be unmistakably from this place and could not be mistaken for any other Indian region. Do not use generic marigold-and-mandap wedding imagery, and nothing from other regions.` : `CULTURE (most important): the subject names a community or place. Use what you know of its real wedding traditions and show what makes it different from every other: its own traditional clothing and jewellery, ceremony and rituals, architecture and landscape, flowers and food, music, and signature colours. No generic Indian wedding look and no yellow haldi party unless the subject asks for it.`,
    scene ? `Scene to show: ${scene}.` : '',
    `Photorealistic editorial wedding photography, natural light, no text, no watermark. Subject: ${prompt}.`,
    varied,
    brief?.headline ? `Event: ${String(brief.headline).slice(0, 150)}.` : '',
    brief?.details ? `Details: ${String(brief.details).slice(0, 400)}.` : '',
    context.length ? `Related notes on the board: ${context.join('; ')}.` : '',
    region ? 'Colours: only those of this place as described above; ignore any other board colours.' : palette.length ? `Soft colour hint (not strict): ${palette.slice(0, 3).join(', ')}.` : '',
  ].filter(Boolean).join(' ')
  try {
    const made = await generateImage(full, palette)
    // real pictures are kept in the moodboard folder so the link never expires; the mock gradient stays inline
    const m = made.match(/^data:image\/(png|jpeg);base64,(.+)$/)
    const url = m ? await saveImage(Buffer.from(m[2], 'base64')) : made
    return NextResponse.json({ url, mock: !process.env.OPENAI_API_KEY })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Image generation failed.' }, { status: 502 })
  }
}
