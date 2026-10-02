import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Play, Check, Gift,
} from 'lucide-react';
import { getCategories, getProducts } from '../api/catalog';
import type { Category, Product } from '../types';
import { formatINR } from '../lib/format';
import { sweetImage } from '../lib/sweetImage';
import { FLAVOURS, FLAVOUR_ORDER, flavourKeyOf, flavourOf, type FlavourKey } from '../lib/flavour';
import { useCartStore } from '../store/cart';
import Reveal from '../components/Reveal';

/* ══════════════════════════════════════════════════════════════════════
   HOMEPAGE — "BRIGHT COLOUR" (client-approved rebrand).
   A playful, high-energy storefront organised around four flavour-colours:
   Rose · Saffron · Pista & Malai · Mango & Kesar. Heavy grotesque display
   type with italic-serif accents, bold ink borders, pastel-tinted cards and
   skewed brand ribbons. Everything is wired to real catalogue data, cart and
   routing. Colour-coding comes from lib/flavour.ts.
══════════════════════════════════════════════════════════════════════ */

const INK = 'var(--sf-ink)';
const PAPER = 'var(--sf-paper)';
const PINK = 'var(--sf-fl-rose)';

const ff = 'Hanken Grotesk, system-ui, sans-serif';

function clip(s: string | undefined, n = 118): string {
  if (!s) return '';
  const t = s.trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

function prodImage(p: Product): string {
  return p.images?.[0] || sweetImage(p.name);
}

function resolveCat(p: Product, byId: Map<string, Category>): Category | undefined {
  const c = p.categoryId;
  if (c && typeof c === 'object') return c as Category;
  if (typeof c === 'string') return byId.get(c);
  return undefined;
}

/* ══════════════════════════════════════
   SHARED BITS
══════════════════════════════════════ */
function BigHeadline({
  head, em, light = false, size = 'clamp(40px, 6vw, 84px)',
}: { head: string; em: string; light?: boolean; size?: string }) {
  return (
    <h2 className="br-display m-0" style={{ fontSize: size, color: light ? PAPER : INK }}>
      {head}{' '}
      <span className="br-em" style={{ color: light ? 'var(--sf-gold)' : INK }}>{em}</span>
    </h2>
  );
}

function FlavourTag({ k }: { k: FlavourKey }) {
  const f = FLAVOURS[k];
  return (
    <span
      className="br-ink-border inline-flex items-center text-[11px] font-extrabold uppercase"
      style={{ letterSpacing: '0.08em', background: f.color, color: f.on, padding: '4px 11px', borderRadius: 999 }}
    >
      {f.label}
    </span>
  );
}

function AddBtn({ onAdd, colour }: { onAdd: () => void; colour: string }) {
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { onAdd(); setAdded(true); window.setTimeout(() => setAdded(false), 1400); }}
      aria-label="Add to bag"
      className="br-ink-border inline-flex items-center gap-1.5 font-extrabold text-[13px] transition-transform hover:-translate-y-0.5 active:scale-95"
      style={{ minHeight: 40, padding: '0 16px', borderRadius: 999, cursor: 'pointer', color: INK, background: added ? 'var(--sf-fl-pista)' : colour }}
    >
      {added ? <><Check size={14} /> Added</> : <>Add +</>}
    </button>
  );
}

/* ══════════════════════════════════════
   1 — HERO
══════════════════════════════════════ */
function Hero({ feature }: { feature: Product | null }) {
  const addItem = useCartStore((s) => s.addItem);
  const img = feature ? prodImage(feature) : sweetImage('rose coconut barfi');
  const name = feature?.name ?? 'Rose Coconut Barfi';
  const fk = flavourKeyOf(name);

  return (
    <section style={{ background: PAPER, padding: '36px 24px 20px' }}>
      <div className="max-w-[1320px] mx-auto grid gap-10 items-center" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.08fr)' }}>
        {/* text */}
        <div className="flex flex-col gap-6" style={{ minWidth: 0 }}>
          <span className="br-chip self-start" style={{ background: '#fff' }}>
            <span className="br-dot" style={{ background: 'var(--sf-fl-pista)' }} /> Handmade mithai &amp; namkeen
          </span>
          <h1 className="br-display m-0" style={{ fontSize: 'clamp(46px, 6.6vw, 92px)', color: INK }}>
            Sweets that<br />taste of{' '}
            <span className="br-em br-ink-border" style={{ color: INK, background: PINK, padding: '0 14px', borderRadius: 14, display: 'inline-block', lineHeight: 1.1 }}>
              gulab
            </span>
          </h1>
          <p className="m-0" style={{ fontSize: 18, lineHeight: 1.6, color: 'var(--sf-ink-soft)', maxWidth: 440 }}>
            Rose, saffron, pistachio and mango, in sweets made for gifting and sharing.
          </p>
          <div className="flex gap-3 flex-wrap mt-1">
            <a href="#shop" className="sf-btn sf-btn-primary br-offset" style={{ minHeight: 54, padding: '0 26px', fontSize: 15 }}>
              Shop the colours <ArrowRight size={18} />
            </a>
            <a href="#watch" className="sf-btn sf-btn-ghost" style={{ minHeight: 54, padding: '0 22px', fontSize: 15 }}>
              <span className="br-dot flex items-center justify-center" style={{ width: 24, height: 24, background: 'var(--sf-gold)' }}>
                <Play size={11} fill={INK} color={INK} />
              </span>
              Watch the videos
            </a>
          </div>
          {/* colour swatches */}
          <div className="grid gap-3 mt-2" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))', maxWidth: 520 }}>
            {FLAVOUR_ORDER.map((k, i) => {
              const f = FLAVOURS[k];
              return (
                <a key={k} href="#shop" className="br-card br-wobble overflow-hidden no-underline" style={{ animationDelay: `${i * 0.3}s` }}>
                  <div style={{ height: 78, background: f.color }} />
                  <div className="px-2.5 py-2 font-extrabold text-[13px]" style={{ color: INK }}>{f.label.split(' ')[0]}</div>
                </a>
              );
            })}
          </div>
        </div>

        {/* now-playing card */}
        <div className="br-card overflow-hidden relative" style={{ minWidth: 0 }}>
          <div className="relative" style={{ background: FLAVOURS[fk].tint }}>
            <img
              src={img} alt={name} className="sf-kb"
              style={{ width: '100%', height: 'clamp(380px, 42vw, 560px)', objectFit: 'cover', display: 'block' }}
              onError={(e) => { e.currentTarget.src = sweetImage(name); }}
            />
            <span className="br-chip absolute top-4 left-4" style={{ background: '#fff' }}>
              <span className="br-dot br-wobble" style={{ background: PINK }} /> NOW PLAYING
            </span>
            <span
              className="absolute top-4 right-4 br-ink-border animate-spin-slow flex items-center justify-center text-center"
              style={{ width: 86, height: 86, borderRadius: 999, background: 'var(--sf-gold)' }}
            >
              <span className="sf-tag" style={{ fontSize: 8, color: INK, lineHeight: 1.3, fontWeight: 700 }}>
                VYAS · SWEETS<br />MITHAI · NAMKEEN
              </span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 p-4" style={{ borderTop: `2px solid ${INK}` }}>
            <div className="min-w-0">
              <div className="sf-tag" style={{ color: FLAVOURS[fk].color, letterSpacing: '0.1em', fontWeight: 700 }}>
                {FLAVOURS[fk].label}
              </div>
              <div className="br-display truncate" style={{ fontSize: 24, color: INK, fontWeight: 800 }}>{name}</div>
            </div>
            {feature && (
              <button
                type="button" onClick={() => addItem(feature._id)}
                className="sf-btn sf-btn-primary shrink-0" style={{ minHeight: 46, padding: '0 18px', fontSize: 14 }}
              >
                Add to bag +
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   2 — SKEWED BRAND RIBBONS
══════════════════════════════════════ */
function Ribbons() {
  const flavours = ['ROSE', 'PISTA', 'MANGO', 'MALAI', 'ELAICHI', 'KAJU', 'KESAR', 'SAFFRON'];
  const occasions = ['made for gifting', 'made for sharing', 'made for Diwali', 'made for weddings', 'made for festivals'];
  const burst = ' ✳ ';
  return (
    <section className="sf-bleed" style={{ padding: '26px 0', background: PAPER, overflow: 'hidden' }}>
      <div className="br-ribbon br-ribbon-skew-a" style={{ background: PINK, marginBottom: -10 }}>
        <div className="animate-marquee br-ribbon-text" style={{ width: 'max-content', animationDuration: '34s', fontSize: 28, color: INK }}>
          {[...flavours, ...flavours].map((t, i) => <span key={i}>{t}{burst}</span>)}
        </div>
      </div>
      <div className="br-ribbon br-ribbon-skew-b" style={{ background: 'var(--sf-gold)' }}>
        <div className="animate-marquee br-ribbon-text" style={{ width: 'max-content', animationDuration: '40s' }}>
          {[...occasions, ...occasions].map((t, i) => (
            <span key={i} className="br-em" style={{ fontSize: 26, color: INK }}>{t}<span className="mx-6" style={{ fontFamily: ff }}>•</span></span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   3 — WATCH (reel cards)
══════════════════════════════════════ */
function WatchReels({ items }: { items: Product[] }) {
  const reels = items.slice(0, 5);
  if (reels.length === 0) return null;
  return (
    <section id="watch" className="scroll-mt-24">
      <div className="max-w-[1320px] mx-auto flex flex-col gap-8">
        <div className="flex flex-col gap-3" style={{ maxWidth: 760 }}>
          <BigHeadline head="Watch every sweet" em="up close." size="clamp(34px, 4.6vw, 60px)" />
          <p className="m-0" style={{ fontSize: 16, color: 'var(--sf-ink-soft)' }}>
            Five short films. Tap one to watch it full screen.
          </p>
        </div>
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
          {reels.map((p, i) => {
            const f = flavourOf(p.name);
            return (
              <Link
                key={p._id} to={`/product/${p.slug}`}
                className="br-card sf-hover relative overflow-hidden flex flex-col no-underline"
                style={{ background: f.color, minHeight: 320 }}
              >
                <div className="flex items-center justify-between p-3.5">
                  <span className="br-chip" style={{ background: '#fff', fontSize: 11, padding: '3px 10px' }}>{`0${i + 1} / 0${reels.length}`}</span>
                  <span className="br-dot flex items-center justify-center" style={{ width: 34, height: 34, background: '#fff' }}>
                    <Play size={14} fill={INK} color={INK} />
                  </span>
                </div>
                <div className="flex-1" />
                <div className="m-3.5 br-ink-border" style={{ background: f.color, borderRadius: 16, padding: '12px 14px' }}>
                  <div className="sf-tag" style={{ color: INK, letterSpacing: '0.08em', fontWeight: 700, opacity: 0.75 }}>{f.label}</div>
                  <div className="br-display" style={{ fontSize: 19, color: INK, fontWeight: 800 }}>{p.name}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   4 — SHOP BY COLOUR
══════════════════════════════════════ */
function ColourCard({ product }: { product: Product }) {
  const addItem = useCartStore((s) => s.addItem);
  const f = flavourOf(product.name);
  return (
    <article className="br-card sf-hover flex flex-col overflow-hidden h-full">
      <Link to={`/product/${product.slug}`} className="relative block overflow-hidden" style={{ height: 210, background: f.tint, borderBottom: `2px solid ${INK}` }}>
        <img
          src={prodImage(product)} alt={product.name} loading="lazy"
          className="sf-hover"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          onError={(e) => { e.currentTarget.src = sweetImage(product.name); }}
        />
        <span className="absolute top-3 left-3"><FlavourTag k={f.key} /></span>
      </Link>
      <div className="flex flex-col gap-2 flex-1" style={{ padding: '16px 16px 18px' }}>
        <Link to={`/product/${product.slug}`} className="no-underline">
          <h3 className="br-display m-0" style={{ fontSize: 20, color: INK, fontWeight: 800 }}>{product.name}</h3>
        </Link>
        <p className="m-0 flex-1" style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--sf-ink-soft)' }}>
          {clip(product.shortDescription || product.description, 82) || 'A Vyas Sweets house favourite.'}
        </p>
        <div className="flex items-center justify-between mt-1.5">
          <span className="sf-num font-extrabold text-[15px]" style={{ color: INK }}>
            {formatINR(product.price)}
            <span className="font-semibold text-[12px]" style={{ color: 'var(--sf-ink-soft)' }}> / {product.weight}{product.unit}</span>
          </span>
          <AddBtn onAdd={() => addItem(product._id)} colour={f.color} />
        </div>
      </div>
    </article>
  );
}

function ShopByColour({ products }: { products: Product[] }) {
  const [active, setActive] = useState<FlavourKey | 'all'>('all');

  const counts = useMemo(() => {
    const m: Record<string, number> = { rose: 0, saffron: 0, pista: 0, mango: 0 };
    for (const p of products) m[flavourKeyOf(p.name)] += 1;
    return m;
  }, [products]);

  const shown = useMemo(
    () => (active === 'all' ? products : products.filter((p) => flavourKeyOf(p.name) === active)),
    [products, active],
  ).slice(0, 16);

  return (
    <section id="shop" className="scroll-mt-24">
      <div className="max-w-[1320px] mx-auto flex flex-col gap-8">
        <BigHeadline head="Shop by" em="colour." size="clamp(40px, 5.2vw, 72px)" />

        <div role="group" aria-label="Filter by colour" className="flex gap-2.5 flex-wrap">
          <button
            type="button" onClick={() => setActive('all')} aria-pressed={active === 'all'}
            className={`br-chip ${active === 'all' ? 'br-chip-on' : ''}`} style={{ minHeight: 44 }}
          >
            <span className="inline-flex -space-x-1.5">
              {FLAVOUR_ORDER.map((k) => <span key={k} className="br-dot" style={{ background: FLAVOURS[k].color }} />)}
            </span>
            All colours <span className="opacity-60">{products.length}</span>
          </button>
          {FLAVOUR_ORDER.map((k) => {
            const f = FLAVOURS[k];
            const on = active === k;
            return (
              <button
                key={k} type="button" onClick={() => setActive(k)} aria-pressed={on}
                className={`br-chip ${on ? 'br-chip-on' : ''}`} style={{ minHeight: 44 }}
              >
                <span className="br-dot" style={{ background: f.color }} />
                {f.label} <span className="opacity-60">{counts[k]}</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
          {shown.map((p) => <ColourCard key={p._id} product={p} />)}
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   5 — SPOTLIGHT (bento)
══════════════════════════════════════ */
function SpotlightCard({ product, tall = false }: { product: Product; tall?: boolean }) {
  const addItem = useCartStore((s) => s.addItem);
  const f = flavourOf(product.name);
  const chips = (product.shortDescription || product.description || '')
    .split(/[,.]/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
  return (
    <div className="br-card flex flex-col gap-5" style={{ background: f.color, padding: 'clamp(22px, 2.4vw, 34px)', minHeight: tall ? 340 : undefined }}>
      <div className="sf-tag" style={{ color: INK, letterSpacing: '0.12em', fontWeight: 700, opacity: 0.8 }}>{f.label}</div>
      <h3 className="br-display m-0" style={{ fontSize: 'clamp(30px, 3.4vw, 52px)', color: INK, fontWeight: 800 }}>{product.name}</h3>
      <p className="m-0" style={{ fontSize: 16, lineHeight: 1.55, color: 'rgba(26,20,16,0.78)', maxWidth: 460 }}>
        {clip(product.shortDescription || product.description, 130) || 'A Vyas Sweets house signature.'}
      </p>
      {chips.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {chips.map((c, i) => <span key={i} className="br-chip" style={{ background: '#fff', fontSize: 12 }}>{clip(c, 20)}</span>)}
        </div>
      )}
      <div className="flex gap-2.5 flex-wrap mt-auto">
        <button type="button" onClick={() => addItem(product._id)} className="sf-btn sf-btn-dark" style={{ minHeight: 48, padding: '0 20px', fontSize: 14 }}>
          Add to bag +
        </button>
        <Link to={`/product/${product.slug}`} className="sf-btn sf-btn-ghost" style={{ minHeight: 48, padding: '0 20px', fontSize: 14 }}>
          Watch full screen
        </Link>
      </div>
    </div>
  );
}

function Spotlight({ items }: { items: Product[] }) {
  const picks = items.slice(0, 2);
  if (picks.length === 0) return null;
  return (
    <section id="spotlight" className="scroll-mt-24">
      <div className="max-w-[1320px] mx-auto flex flex-col gap-8">
        <BigHeadline head="In the" em="spotlight." size="clamp(34px, 4.4vw, 58px)" />
        <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
          {picks.map((p, i) => <SpotlightCard key={p._id} product={p} tall={i === 0} />)}
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   6 — MIXED GIFT BOX
══════════════════════════════════════ */
function GiftBox({ sweets }: { sweets: Product[] }) {
  const addItem = useCartStore((s) => s.addItem);
  const [size, setSize] = useState(6);
  const [box, setBox] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const byId = useMemo(() => {
    const m = new Map<string, Product>();
    sweets.forEach((p) => m.set(p._id, p));
    return m;
  }, [sweets]);

  const full = box.length >= size;
  const pct = Math.round((box.length / size) * 100);
  const picks = sweets.slice(0, 9);

  const add = (id: string) => { if (box.length < size) { setBox((b) => [...b, id]); setDone(false); } };
  const removeAt = (i: number) => { setBox((b) => b.filter((_, k) => k !== i)); setDone(false); };
  const pickSize = (n: number) => { setSize(n); setBox((b) => b.slice(0, n)); setDone(false); };
  const addBoxToCart = () => {
    if (box.length === 0) return;
    box.forEach((id) => addItem(id));
    setBox([]); setDone(true);
  };

  return (
    <section id="box" className="scroll-mt-24">
      <div className="max-w-[1320px] mx-auto">
        <div className="br-card" style={{ background: 'var(--sf-gold)', padding: 'clamp(26px, 3vw, 48px)' }}>
          <div className="flex flex-wrap gap-12 items-start">
            {/* left — copy + picks */}
            <div className="flex flex-col gap-6" style={{ flex: '1 1 440px', minWidth: 0 }}>
              <h2 className="br-display m-0" style={{ fontSize: 'clamp(36px, 4.4vw, 60px)', color: INK, fontWeight: 800 }}>
                A box full of <span className="br-em">every colour.</span>
              </h2>
              <p className="m-0" style={{ fontSize: 17, lineHeight: 1.55, color: 'rgba(26,20,16,0.8)', maxWidth: 500 }}>
                Mix rose, saffron, pistachio and mango in one gift box for Diwali, weddings and every
                celebration in between.
              </p>
              <div role="group" aria-label="Box size" className="flex gap-2.5">
                {[6, 9, 12].map((n) => (
                  <button
                    key={n} type="button" onClick={() => pickSize(n)} aria-pressed={size === n}
                    className={`br-chip ${size === n ? 'br-chip-on' : ''}`} style={{ minHeight: 44 }}
                  >
                    Box of {n}
                  </button>
                ))}
              </div>
              <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                {picks.map((p) => {
                  const f = flavourOf(p.name);
                  return (
                    <button
                      key={p._id} type="button" onClick={() => add(p._id)} disabled={full}
                      aria-label={`Add ${p.name} to box`}
                      className="br-card overflow-hidden text-left transition-transform hover:-translate-y-0.5"
                      style={{ cursor: full ? 'default' : 'pointer', opacity: full ? 0.45 : 1 }}
                    >
                      <img src={prodImage(p)} alt="" style={{ width: '100%', height: 70, objectFit: 'cover', display: 'block', background: f.tint, borderBottom: `2px solid ${INK}` }} onError={(e) => { e.currentTarget.src = sweetImage(p.name); }} />
                      <span className="block text-[12px] font-bold leading-tight px-2 py-1.5" style={{ color: INK }}>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* right — box summary */}
            <div className="br-card flex flex-col gap-5" style={{ flex: '1 1 380px', minWidth: 0, background: PAPER, padding: 24 }}>
              <div className="flex justify-between items-baseline">
                <h3 className="br-display m-0" style={{ fontSize: 26, color: INK, fontWeight: 800 }}>Your box</h3>
                <span className="sf-num font-extrabold text-[15px]" style={{ color: PINK }}>{box.length} of {size}</span>
              </div>
              <div className="br-ink-border h-3 rounded-full overflow-hidden" style={{ background: '#fff' }}>
                <div style={{ height: '100%', width: `${pct}%`, background: PINK, transition: 'width .4s cubic-bezier(.2,.7,.2,1)' }} />
              </div>
              <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${size === 12 ? 4 : 3}, minmax(0, 1fr))` }}>
                {Array.from({ length: size }).map((_, i) => {
                  const id = box[i];
                  const p = id ? byId.get(id) : undefined;
                  const f = p ? flavourOf(p.name) : null;
                  return p ? (
                    <button
                      key={i} type="button" onClick={() => removeAt(i)} aria-label={`Remove ${p.name}`}
                      className="sf-pop br-ink-border overflow-hidden"
                      style={{ aspectRatio: '1', padding: 0, borderRadius: 12, cursor: 'pointer', background: f!.tint }}
                    >
                      <img src={prodImage(p)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} onError={(e) => { e.currentTarget.src = sweetImage(p.name); }} />
                    </button>
                  ) : (
                    <div key={i} className="flex items-center justify-center br-display" style={{ aspectRatio: '1', borderRadius: 12, border: `2px dashed ${INK}`, color: 'rgba(26,20,16,0.4)', fontSize: 20, background: FLAVOURS[FLAVOUR_ORDER[i % 4]].tint }}>
                      {i + 1}
                    </div>
                  );
                })}
              </div>
              <button
                type="button" onClick={addBoxToCart} disabled={box.length === 0}
                className="sf-btn sf-btn-primary br-offset" style={{ minHeight: 54, fontSize: 15, opacity: box.length === 0 ? 0.5 : 1 }}
              >
                {done ? 'Box added to cart ✓' : (full ? 'Add a mixed box +' : `Add a mixed box + (${box.length}/${size})`)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   7 — NAMKEEN STRIP (gallery of savoury)
══════════════════════════════════════ */
function NamkeenStrip({ items }: { items: Product[] }) {
  if (items.length === 0) return null;
  return (
    <section id="namkeen" className="scroll-mt-24">
      <div className="max-w-[1320px] mx-auto flex flex-col gap-8">
        <BigHeadline head="For the ones who'd rather" em="have it spicy." size="clamp(32px, 4.2vw, 56px)" />
        <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
          {items.slice(0, 4).map((n) => {
            const f = flavourOf(n.name);
            return (
              <Link
                key={n._id} to={`/product/${n.slug}`}
                className="br-card sf-hover relative block overflow-hidden no-underline"
                style={{ height: 380 }}
              >
                <img
                  className="absolute inset-0 sf-hover" src={prodImage(n)} alt={n.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', background: f.tint }}
                  onError={(e) => { e.currentTarget.src = sweetImage(n.name); }}
                />
                <span className="absolute top-3 left-3"><FlavourTag k={f.key} /></span>
                <div
                  className="absolute flex items-center justify-between gap-2.5 br-ink-border"
                  style={{ left: 12, right: 12, bottom: 12, background: '#fff', borderRadius: 16, padding: '12px 16px' }}
                >
                  <span className="br-display" style={{ fontSize: 18, color: INK, fontWeight: 800 }}>{n.name}</span>
                  <ArrowUpRight size={20} color={INK} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════
   EMPTY STATE
══════════════════════════════════════ */
function EmptyState() {
  return (
    <div className="text-center" style={{ padding: '96px 24px' }}>
      <div className="br-card w-20 h-20 mx-auto flex items-center justify-center mb-5" style={{ background: PINK, borderRadius: 24 }}>
        <Gift size={32} color={INK} />
      </div>
      <h2 className="br-display m-0 mb-2" style={{ fontSize: 28, color: INK, fontWeight: 800 }}>Coming soon</h2>
      <p className="mb-6" style={{ color: 'var(--sf-ink-soft)' }}>We're stocking the counter with fresh products.</p>
      <Link to="/admin/products" className="sf-btn sf-btn-primary br-offset" style={{ minHeight: 48, padding: '0 22px' }}>
        Add products from admin <ArrowRight size={14} />
      </Link>
    </div>
  );
}

/* ══════════════════════════════════════
   PAGE
══════════════════════════════════════ */
const SAVOURY =
  /namkeen|farsan|snack|savour|chips|khakhra|fafda|papdi|mathiya|\bsev\b|roasted|makhana|chana|peanut|mixture|chi[vw]da|bhujia/i;

function withTimeout<T>(p: Promise<T>, ms = 8000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), ms))]);
}

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      withTimeout(getCategories()),
      withTimeout(getProducts({ limit: 48, sort: 'newest' })),
      withTimeout(getProducts({ limit: 8, featured: true })),
    ]).then(([c, p, f]) => {
      if (!alive) return;
      if (c.status === 'fulfilled') setCategories(c.value);
      if (p.status === 'fulfilled') setProducts(p.value.items);
      if (f.status === 'fulfilled') setFeatured(f.value.items);
    }).finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);

  const byId = useMemo(() => {
    const m = new Map<string, Category>();
    categories.forEach((c) => m.set(c._id, c));
    return m;
  }, [categories]);

  const isSavoury = useCallback((p: Product) => {
    const c = resolveCat(p, byId);
    return SAVOURY.test(c?.name ?? '') || SAVOURY.test(p.name);
  }, [byId]);

  const sweets = useMemo(() => products.filter((p) => !isSavoury(p)), [products, isSavoury]);
  const namkeen = useMemo(() => products.filter(isSavoury), [products, isSavoury]);
  const heroFeature = featured[0] ?? products[0] ?? null;
  const reelSource = featured.length ? featured : products;

  return (
    <div style={{ background: PAPER, color: INK, overflow: 'hidden' }}>
      <Hero feature={heroFeature} />
      <Ribbons />

      <div className="flex flex-col" style={{ gap: 0 }}>
        {!ready ? (
          <div className="flex flex-col items-center gap-3" style={{ padding: '120px 24px' }}>
            <div className="w-12 h-12 rounded-full border-4 animate-spin" style={{ borderColor: 'rgba(245,51,140,0.2)', borderTopColor: PINK }} />
            <p className="sf-tag" style={{ letterSpacing: '0.14em', color: 'var(--sf-ink-soft)' }}>Loading the counter…</p>
          </div>
        ) : products.length === 0 && categories.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <div style={{ padding: '72px 24px 0' }}>
              <Reveal variant="up"><WatchReels items={reelSource} /></Reveal>
            </div>
            <div style={{ padding: '72px 24px 0' }}>
              <Reveal variant="up"><ShopByColour products={products} /></Reveal>
            </div>
            <div style={{ padding: '72px 24px 0' }}>
              <Reveal variant="up"><Spotlight items={featured.length ? featured : sweets} /></Reveal>
            </div>
            <div style={{ padding: '72px 24px 0' }}>
              <Reveal variant="fade"><GiftBox sweets={sweets.length ? sweets : products} /></Reveal>
            </div>
            {namkeen.length > 0 && (
              <div style={{ padding: '72px 24px 0' }}>
                <Reveal variant="up"><NamkeenStrip items={namkeen} /></Reveal>
              </div>
            )}
          </>
        )}
        <div style={{ height: 24 }} />
      </div>
    </div>
  );
}
