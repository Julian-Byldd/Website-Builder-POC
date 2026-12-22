/** The extra questions a long-page template can ask in the Build form. Each group's answers live in `story.more[key]`; a block with `formKey: <key>` shows them
 *  (see MORE in puck/journal.tsx). Anything left empty keeps the template's own sample words. */
export interface MoreField { k: string; label: string; ph?: string; area?: boolean }
export interface MoreList { k: string; label: string; add: string; fields: MoreField[] }
export interface MoreGroup { key: string; title: string; hint?: string; fields?: MoreField[]; lists?: MoreList[] }

export const MORE_GROUPS: MoreGroup[] = [
  { key: 'families', title: 'Your families', hint: 'The lines under the names at the top of your site.', fields: [
    { k: 'lead', label: 'Line above', ph: 'Together with their families' },
    { k: 'aNames', label: 'Partner one’s parents', ph: 'Mr Rajesh & Mrs Sunita Mehta' }, { k: 'aPlace', label: 'Where they live', ph: 'Jaipur' },
    { k: 'bNames', label: 'Partner two’s parents', ph: 'Mr Vikram & Mrs Neelam Kapoor' }, { k: 'bPlace', label: 'Where they live', ph: 'New Delhi' },
  ] },
  { key: 'family', title: 'Grandparents and siblings', fields: [
    { k: 'grandparents', label: 'Grandparents (one per line)', ph: 'Nani and Nana (Shanti & Om Prakash Mehta)', area: true },
    { k: 'siblings', label: 'Siblings (one per line)', ph: 'Ishaan Mehta (Anika’s brother)', area: true },
  ] },
  { key: 'party', title: 'Wedding party', lists: [
    { k: 'bride', label: 'Bride’s side', add: '+ Add a person', fields: [{ k: 'name', label: 'Name', ph: 'Riya Kapoor' }, { k: 'role', label: 'Role', ph: 'Maid of honour' }] },
    { k: 'groom', label: 'Groom’s side', add: '+ Add a person', fields: [{ k: 'name', label: 'Name', ph: 'Ishaan Mehta' }, { k: 'role', label: 'Role', ph: 'Best man' }] },
  ] },
  { key: 'phototeam', title: 'Photos on the day', fields: [
    { k: 'wall', label: 'Guest photo wall', ph: 'Upload your photos during the wedding.', area: true },
    { k: 'photographer', label: 'Photographer', ph: 'Stories by Joseph Radhik' },
  ] },
  { key: 'gallery', title: 'Engagement shoot photos', hint: 'The photo gallery on your home page. These are the same photos as in the Photos & memories step.' },
  { key: 'celebrations', title: 'About the celebrations', fields: [{ k: 'intro', label: 'Words above the schedule', ph: 'Six celebrations over four nights, and a farewell brunch…', area: true }] },
  { key: 'dress', title: 'What to wear and pack', lists: [
    { k: 'wear', label: 'What to wear', add: '+ Add an event', fields: [{ k: 'event', label: 'Event', ph: 'Haldi' }, { k: 'look', label: 'Colours or dress', ph: 'Yellow' }] },
    { k: 'pack', label: 'Good to pack', add: '+ Add an item', fields: [{ k: 'item', label: 'Item', ph: 'Sunscreen and sunglasses' }] },
  ], fields: [{ k: 'weather', label: 'Weather line', ph: '24–29 °C, sunny, light breeze in the evenings' }] },
  { key: 'rituals', title: 'Guide to your rituals', hint: 'Explain the ceremonies to guests who have not seen them.', lists: [
    { k: 'items', label: 'Rituals', add: '+ Add a ritual', fields: [{ k: 'name', label: 'Name', ph: 'Haldi' }, { k: 'text', label: 'What happens', ph: 'Turmeric paste is applied to the couple for luck and glow.', area: true }] },
  ] },
  { key: 'travel', title: 'Getting there', fields: [
    { k: 'intro', label: 'Summary', ph: 'Fly into Cancún International Airport (CUN)…', area: true },
    { k: 'fly', label: 'Fly into', ph: 'Cancún International Airport (CUN)' }, { k: 'routes', label: 'Popular routes', ph: 'Mumbai or Delhi via London…', area: true },
    { k: 'transfer', label: 'Airport to hotel', ph: '25 minutes. Send us your flight number…', area: true }, { k: 'visa', label: 'Visa', ph: 'Indian passport holders need…', area: true },
    { k: 'currency', label: 'Currency', ph: 'Mexican peso (MXN)' }, { k: 'timezone', label: 'Time zone', ph: 'Eastern Standard Time (GMT −5)' }, { k: 'around', label: 'Getting around', ph: 'Hotel shuttles run between every event.', area: true },
  ] },
  { key: 'hotel', title: 'Where to stay', fields: [
    { k: 'name', label: 'Hotel', ph: 'Hacienda del Mar' }, { k: 'blurb', label: 'Price and dates', ph: 'USD 245 per night, breakfast included.', area: true },
    { k: 'code', label: 'Booking code', ph: 'ANIKAROHAN28' }, { k: 'bookBy', label: 'Book by', ph: '1 December 2027' },
    { k: 'phone', label: 'Phone', ph: '+52 998 555 0142' }, { k: 'email', label: 'Email', ph: 'groups@hotel.example' },
  ], lists: [{ k: 'others', label: 'Other places to stay', add: '+ Add a hotel', fields: [{ k: 'name', label: 'Name', ph: 'Casa Coral Boutique Hotel' }, { k: 'detail', label: 'Distance and price', ph: '5 min walk · from USD 160' }] }] },
  { key: 'todo', title: 'Things to do', lists: [{ k: 'items', label: 'Ideas', add: '+ Add an idea', fields: [{ k: 'name', label: 'What', ph: 'Cenotes' }, { k: 'detail', label: 'Note', ph: 'Swim in a cenote: Ik Kil and Dos Ojos' }] }] },
  { key: 'gifts', title: 'Gifts and blessings', fields: [{ k: 'intro', label: 'Words', ph: 'Your presence is the gift…', area: true }], lists: [{ k: 'items', label: 'Ways to give', add: '+ Add one', fields: [{ k: 'label', label: 'Title', ph: 'Honeymoon fund' }, { k: 'text', label: 'Details', ph: 'Kyoto and Hokkaido, spring 2028' }] }] },
  { key: 'faq', title: 'Questions guests ask', lists: [{ k: 'items', label: 'Questions', add: '+ Add a question', fields: [{ k: 'q', label: 'Question', ph: 'Can I bring a guest?' }, { k: 'a', label: 'Answer', ph: 'Only guests named on your invitation.', area: true }] }] },
  { key: 'contacts', title: 'Who to call', lists: [{ k: 'items', label: 'People', add: '+ Add a person', fields: [{ k: 'name', label: 'Name', ph: 'Priya Sethi' }, { k: 'role', label: 'Role', ph: 'Wedding planner' }, { k: 'phone', label: 'Phone', ph: '+91 98200 55501' }, { k: 'email', label: 'Email', ph: 'priya@example.com' }] }] },
]
