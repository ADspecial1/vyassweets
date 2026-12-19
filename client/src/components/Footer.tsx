import { Link } from 'react-router-dom';
import { MapPin, Phone, Heart } from 'lucide-react';
import { STORES, CONTACT } from '../lib/stores';

/* Storefront footer — "Bright Colour" rebrand.
   Near-black band, "Come say hi" headline, colour info cards (one per shop) and
   a giant four-colour VYAS wordmark. Historic logo mark kept untouched. */

const INK = 'var(--sf-ink)';
const PAPER = 'var(--sf-paper)';

const FL = {
  rose: '#F5338C', saffron: '#F6921E', pista: '#6DBE45', mango: '#FFC22E', crimson: '#C41230',
};

// One shop card per branch (distinct colour), then shared Hours / Contact / Follow.
const SHOP_COLOURS = [FL.rose, FL.crimson];
const INFO_CARDS: { h: string; body: React.ReactNode; colour: string }[] = [
  { h: 'Hours', body: <>Open 8:15 AM daily<br />Fresh batches every morning</>, colour: FL.saffron },
  { h: 'Contact', body: <>{CONTACT.phone}<br />{CONTACT.email}</>, colour: FL.pista },
  { h: 'Follow', body: <>Instagram · Facebook<br />@vyassweets</>, colour: FL.mango },
];

export default function Footer() {
  return (
    <footer className="mt-16 sf-body sf-band-dark" style={{ borderTop: `2px solid ${INK}` }}>
      <div className="relative max-w-[1320px] mx-auto px-6 py-16">

        {/* Headline + actions */}
        <div className="flex flex-wrap gap-8 justify-between items-end mb-12">
          <h2 className="br-display m-0" style={{ fontSize: 'clamp(40px, 6vw, 86px)', color: PAPER, fontWeight: 800 }}>
            Come say hi. <span className="br-em" style={{ color: 'var(--sf-gold)' }}>Taste first.</span>
          </h2>
          <div className="flex gap-3 flex-wrap">
            <a href={CONTACT.whatsappUrl} target="_blank" rel="noreferrer"
              className="sf-btn br-ink-border" style={{ minHeight: 52, padding: '0 24px', background: FL.pista, color: INK, fontWeight: 800 }}>
              <Phone size={16} /> Order on WhatsApp
            </a>
            <a href="https://maps.google.com/?q=Vyas+Sweets+Goregaon+Mumbai" target="_blank" rel="noreferrer"
              className="sf-btn" style={{ minHeight: 52, padding: '0 24px', border: `2px solid ${PAPER}`, color: PAPER, fontWeight: 800 }}>
              <MapPin size={16} /> Find a shop
            </a>
          </div>
        </div>

        {/* Colour info cards — a card per shop, then shared info */}
        <div className="grid gap-4 mb-10" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {STORES.map((store, i) => (
            <a
              key={store.id}
              href={store.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="br-ink-border block transition-transform hover:-translate-y-0.5"
              style={{ background: SHOP_COLOURS[i % SHOP_COLOURS.length], borderRadius: 18, padding: '18px 20px' }}
            >
              <div className="sf-tag flex items-center gap-1.5" style={{ color: INK, letterSpacing: '0.1em', fontWeight: 700, opacity: 0.7 }}>
                <MapPin size={11} /> Shop · {store.name}
              </div>
              <div className="mt-1.5 font-bold" style={{ color: INK, lineHeight: 1.45, fontSize: 14.5 }}>
                {store.lines.map((line) => <span key={line}>{line}<br /></span>)}
                Mumbai — {store.pincode}
              </div>
            </a>
          ))}
          {INFO_CARDS.map(({ h, body, colour }) => (
            <div key={h} className="br-ink-border" style={{ background: colour, borderRadius: 18, padding: '18px 20px' }}>
              <div className="sf-tag" style={{ color: INK, letterSpacing: '0.1em', fontWeight: 700, opacity: 0.7 }}>{h}</div>
              <div className="mt-1.5 font-bold" style={{ color: INK, lineHeight: 1.45, fontSize: 14.5 }}>{body}</div>
            </div>
          ))}
        </div>

        {/* Quick links row */}
        <div className="flex flex-wrap gap-x-7 gap-y-2 mb-12">
          {[
            { to: '/', label: 'Home' },
            { to: '/category/all', label: 'Shop All' },
            { to: '/cart', label: 'My Cart' },
            { to: '/orders', label: 'My Orders' },
          ].map(({ to, label }) => (
            <Link key={to} to={to} className="text-sm font-bold transition-colors hover:text-white" style={{ color: 'rgba(253,244,228,0.7)' }}>
              {label}
            </Link>
          ))}
        </div>

        {/* Bottom bar */}
        <div
          className="pt-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs"
          style={{ borderTop: `1px solid var(--sf-dark-line)`, color: 'rgba(253,244,228,0.5)' }}
        >
          <div className="flex items-center gap-3">
            <img src="/vyas-logo.png" alt="Vyas Sweets & Dry Fruits" className="w-auto" style={{ height: 52 }} />
            <span className="sf-tag hidden sm:inline" style={{ letterSpacing: '0.04em', textTransform: 'none' }}>
              © {new Date().getFullYear()} Vyas Sweets &amp; Dryfruits
            </span>
          </div>
          <p className="flex items-center gap-1.5">
            Crafted with <Heart size={11} style={{ color: FL.rose, fill: FL.rose }} /> in Mumbai, India
          </p>
        </div>
      </div>
    </footer>
  );
}
