/* Storefront-only image resolver.
   Maps a sweet / namkeen name (product or category) to a representative LOCAL
   photo in /public/sweets — real Vyas Sweets studio photography. No network
   calls (previously proxied Wikimedia Commons). Ordered most-specific → generic;
   falls back to a generic mithai platter so a tile is never image-less.

   Used by the customer storefront only (HomePage, ProductCard). Not referenced
   by pages/admin/*. */

const SWEET = (file: string): string => `/sweets/${file}`;

/** Direct handles for hero shots placed by hand on the homepage. */
export const IMG = {
  giftBox: SWEET('motichoor-laddoo.jpg'),
  counter: SWEET('milk-cake.jpg'),
  kajuKatli: SWEET('kesar-kaju-katli.jpg'),
  besanLadoo: SWEET('motichoor-laddoo.jpg'),
  kesarBarfi: SWEET('bikaneri-barfi.jpg'),
  gulabJamun: SWEET('gulab-jamun.jpg'),
} as const;

/* Most-specific → generic. Flavour variants first so "anjeer kaju katli" beats
   the bare "kaju" rule and "mango kalakand" beats bare "kalakand". */
const RULES: [RegExp, string][] = [
  // ── kaju katli (+ flavours) ──
  [/blueberry.*kaju|kaju.*blueberry/,                 'blueberry-kaju-katli.jpg'],
  [/strawberry.*kaju|kaju.*strawberry/,               'strawberry-kaju-katli.jpg'],
  [/anjeer.*kaju|kaju.*anjeer/,                        'anjeer-kaju-katli.jpg'],
  [/kaju|katli|katri/,                                 'kesar-kaju-katli.jpg'],

  // ── kalakand (+ flavours) ──
  [/anjeer.*kalakand/,                                 'anjeer-kalakand.jpg'],
  [/mango.*kalakand|kalakand.*mango|aam.*kalakand/,    'mango-kalakand.jpg'],
  [/rose.*kalakand|gulab.*kalakand/,                   'rose-kalakand.jpg'],
  [/santra.*kalakand|orange.*kalakand/,                'santra-kalakand.jpg'],
  [/kalakand/,                                         'white-kalakand.jpg'],

  // ── shrikhand ──
  [/mango.*shrikhand|a?amrakhand/,                     'mango-shrikhand.jpg'],
  [/rose.*shrikhand/,                                  'rose-shrikhand.jpg'],
  [/shrikhand/,                                        'mango-shrikhand.jpg'],

  // ── chaap ──
  [/santra.*chaap|orange.*chaap/,                      'santra-chaap.jpg'],
  [/chaap/,                                            'kesar-chaap.jpg'],

  // ── peda ──
  [/malai.*peda/,                                      'malai-kesar-peda.jpg'],
  [/rajkot.*peda/,                                     'rajkot-peda.jpg'],
  [/peda/,                                             'kesar-peda.jpg'],

  // ── barfi / vati ──
  [/butterscotch/,                                     'butterscotch-vati.jpg'],
  [/vanilla/,                                          'vanilla-vati.jpg'],
  [/barfi|burfi|\bvati\b|bikaneri|coconut|nariyal|kopra/, 'bikaneri-barfi.jpg'],

  // ── pista roll / dry fruit ──
  [/pista.*roll/,                                      'pista-roll.jpg'],
  [/dry\s*fruit|dryfruit|badam|anjeer|pista|kishmish|\bnuts?\b/, 'pista-roll.jpg'],

  // ── gulab ──
  [/gulab\s*toast|toast|rusk/,                         'gulab-toast.jpg'],
  [/gulab|jamun/,                                      'gulab-jamun.jpg'],

  // ── ras (rasgulla vs rasmalai) ──
  [/rasgulla|rosogolla|rasgolla/,                      'rasgulla.jpg'],
  [/ras\s*malai|rasmalai|bengali|sandesh|rosomalai/,   'ras-malai.jpg'],

  // ── ladoo / jalebi ──
  [/motichoor|ladoo|laddu|ladu|laddoo/,                'motichoor-laddoo.jpg'],
  [/imarti|jalebi|jilebi/,                             'jalebi.jpg'],

  // ── farsan / namkeen / savoury ──
  [/bhakar\s*wadi|bhakarwadi/,                         'corn-bhakarwadi.jpg'],
  [/dry\s*fruit.*chi[vw]da/,                           'dry-fruit-corn-chiwda.jpg'],
  [/corn.*chi[vw]da/,                                  'corn-chiwda.jpg'],
  [/kela.*chi[vw]da|banana.*chi[vw]da/,                'kela-chiwda.jpg'],
  [/poha/,                                             'poha-chiwda.jpg'],
  [/chi[vw]da|chevda|farali|sabudana|upvas|vrat/,      'corn-chiwda.jpg'],
  [/kachori/,                                          'khasta-kachori.jpg'],
  [/samosa/,                                           'punjabi-samosa.jpg'],
  [/khaman/,                                           'nylon-khaman.jpg'],
  [/dhokla/,                                           'white-dhokla.jpg'],
  [/khandvi|dahi/,                                     'dahi-khandvi.jpg'],
  [/aloo\s*wadi|alu\s*wadi|\bwadi\b|patra/,            'aloo-wadi.jpg'],
  [/kesar\s*puri|\bpuri\b/,                            'kesar-puri.jpg'],
  [/bhusa|bhusu|ganthiya|gathiya|\bsev\b|bhujia|fafda|papdi|mathri|mathiya|chakli|chakri|murukku|chorafali|namkeen|farsan|snack|mixture|masala|chana|moong|peanut|\bsing\b/, 'nadiyadi-bhusa.jpg'],
];

/** Resolve a photo URL for any sweet/namkeen name. Never returns empty. */
export function sweetImage(text: string, _w = 500): string {
  const hay = (text || '').toLowerCase();
  for (const [re, file] of RULES) if (re.test(hay)) return SWEET(file);
  return SWEET('milk-cake.jpg');
}

/* Explicit, hand-picked photo per storefront category so the "Shop by Category"
   grid shows a distinct, fitting shot rather than everything collapsing onto the
   same generic fallback. Keyed by lowercased category name. */
const CATEGORY_IMAGE: Record<string, string> = {
  'sweets':               'milk-cake.jpg',
  'bengali sweets':       'ras-malai.jpg',
  'dry fruits sweets':    'anjeer-kaju-katli.jpg',
  'sugar free sweets':    'santra-kalakand.jpg',
  'special basundi':      'rose-shrikhand.jpg',
  'petha':                'vanilla-vati.jpg',
  'premium crunch':       'corn-bhakarwadi.jpg',
  'snacks':               'punjabi-samosa.jpg',
  'shrikhand':            'mango-shrikhand.jpg',
  'halwa':                'jalebi.jpg',
  'baklava':              'pista-roll.jpg',
  'fafda and papdi':      'nadiyadi-bhusa.jpg',
  'upvas specials':       'poha-chiwda.jpg',
  'namkeen':              'corn-chiwda.jpg',
  'roasted snacks':       'dry-fruit-corn-chiwda.jpg',
  'kettle chips':         'kela-chiwda.jpg',
  'makhana':              'white-dhokla.jpg',
  'dry fruits and nuts':  'anjeer-kalakand.jpg',
  'bakery':               'gulab-toast.jpg',
  'dairy products':       'rasgulla.jpg',
  'khakhra':              'khasta-kachori.jpg',
  'paan and mukhwas':     'santra-chaap.jpg',
  'masala':               'nylon-khaman.jpg',
  'combos':               'gulab-jamun.jpg',
  'winter specials':      'malai-kesar-peda.jpg',
  'pickle':               'aloo-wadi.jpg',
  'gift hampers':         'kesar-kaju-katli.jpg',
  'drinks':               'mango-kalakand-2.jpg',
  'peanuts and chana':    'nadiyadi-bhusa.jpg',
  'frozen snacks':        'punjabi-samosa.jpg',
  'summer special':       'mango-kalakand.jpg',
  'dahi bhalle':          'dahi-khandvi.jpg',
  'gudi padwa special':   'bikaneri-barfi.jpg',
};

/** Photo for a storefront category tile. Prefers the curated per-category shot,
    then a name-based match, so no two adjacent tiles repeat. Never empty. */
export function categoryImage(name: string, _w = 400): string {
  const hit = CATEGORY_IMAGE[(name || '').trim().toLowerCase()];
  return hit ? SWEET(hit) : sweetImage(name);
}
