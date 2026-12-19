/* Single source of truth for Vyas Sweets physical shop locations.
   Used by Header ticker, Footer shop cards and the hero copy so a new branch
   only has to be added here. */

export interface StoreLocation {
  id: string;
  /** Short branch label, e.g. "Goregaon West" */
  name: string;
  /** Address lines for display (rendered one per line) */
  lines: string[];
  /** Postal code, formatted for display */
  pincode: string;
  /** Google Maps directions link */
  mapsUrl: string;
}

export const STORES: StoreLocation[] = [
  {
    id: 'goregaon-west',
    name: 'Goregaon West',
    lines: ['Station Road, Goregaon West'],
    pincode: '400 104',
    mapsUrl: 'https://maps.google.com/?q=Vyas+Sweets+Goregaon+West+Mumbai',
  },
  {
    id: 'goregaon-east',
    name: 'Goregaon East',
    lines: [
      'Rajnigandha Shopping Centre,',
      'opp. Krishna Vatika Marg, Gokuldham,',
      'ONGC Colony, Goregaon East',
    ],
    pincode: '400 063',
    mapsUrl:
      'https://maps.google.com/?q=Vyas+Sweets+Rajnigandha+Shopping+Centre+Gokuldham+ONGC+Colony+Goregaon+East+Mumbai+400063',
  },
];

/** Shared brand contact (same line for all branches). */
export const CONTACT = {
  phone: '+91 98693 13539',
  phoneHref: 'tel:+919869313539',
  whatsappUrl: 'https://wa.me/919869313539',
  email: 'hello@vyassweets.in',
};
