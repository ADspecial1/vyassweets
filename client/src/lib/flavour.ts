/* ──────────────────────────────────────────────────────────────────────────
   FLAVOUR-COLOUR SYSTEM — the backbone of the "bright colour" storefront.

   Every sweet / namkeen is mapped to one of four brand flavour-colours so the
   whole shop reads as a colour-coded counter:

     Rose (pink) · Saffron (orange) · Pista & Malai (green) · Mango & Kesar (yellow)

   Resolution is deterministic: real flavour keywords first, then a stable hash
   of the name distributes the remainder evenly across the four — so a product
   always lands on the same colour and no single hue dominates.

   Storefront-only (HomePage, ProductCard, Category/Product pages). Not used by
   pages/admin/*.
────────────────────────────────────────────────────────────────────────── */

export type FlavourKey = 'rose' | 'saffron' | 'pista' | 'mango';

export interface Flavour {
  key: FlavourKey;
  label: string;   // display name for pills / tags
  color: string;   // the solid flavour colour
  tint: string;    // pastel wash for card image wells
  on: string;      // readable text colour on the solid colour
}

export const FLAVOURS: Record<FlavourKey, Flavour> = {
  rose:    { key: 'rose',    label: 'Rose',          color: '#F5338C', tint: '#FBD9E7', on: '#1A1410' },
  saffron: { key: 'saffron', label: 'Saffron',       color: '#F6921E', tint: '#FBE3C6', on: '#1A1410' },
  pista:   { key: 'pista',   label: 'Pista & Malai', color: '#6DBE45', tint: '#DCEFC6', on: '#1A1410' },
  mango:   { key: 'mango',   label: 'Mango & Kesar', color: '#FFC22E', tint: '#FBEEB6', on: '#1A1410' },
};

export const FLAVOUR_ORDER: FlavourKey[] = ['rose', 'saffron', 'pista', 'mango'];

/* Ordered keyword rules — most-specific flavour cues first. */
const RULES: [RegExp, FlavourKey][] = [
  // Rose / pink family
  [/rose|gulab|strawberry|blueberry|falsa|\bpink\b|rajwadi/,                              'rose'],
  // Mango & Kesar / saffron-yellow family
  [/mango|aam|amrakhand|kesar|saffron|shrikhand|basundi|pineapple|ananas/,               'mango'],
  // Pista & Malai / green + creamy + savoury family
  [/pista|malai|peda|rasgulla|rosogolla|rasmalai|ras\s*malai|badam|anjeer|dry\s*fruit|dryfruit|\bnuts?\b|navratan|mixture|\bsev\b|chi[vw]da|poha|khaman|dhokla|khandvi|fafda|papdi|mathiya|mathri|chakli|bhujia|ganthiya|gathiya|wadi|patra|makhana|chana|peanut|\bsing\b|namkeen|farsan|snack|green/, 'pista'],
  // Saffron / orange + fried + classic family
  [/orange|santra|cham|milk\s*cake|jalebi|imarti|butterscotch|gajar|carrot|toast|rusk|motichoor|ladoo|laddu|laddoo|besan|chaap|halwa|petha|vanilla|samosa|kachori|\bpuri\b/, 'saffron'],
  // Coconut / barfi / kalakand → rose (pink-and-white counter classics)
  [/coconut|nariyal|kopra|barfi|burfi|kalakand|\bvati\b|katli|katri|kaju/,                'rose'],
];

/* djb2 — tiny stable string hash for the even-distribution fallback. */
function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Resolve the flavour-colour for any sweet / namkeen / category name. */
export function flavourKeyOf(text: string): FlavourKey {
  const hay = (text || '').toLowerCase();
  for (const [re, key] of RULES) if (re.test(hay)) return key;
  return FLAVOUR_ORDER[hash(hay) % FLAVOUR_ORDER.length];
}

/** Resolve the full flavour descriptor for any name. */
export function flavourOf(text: string): Flavour {
  return FLAVOURS[flavourKeyOf(text)];
}
