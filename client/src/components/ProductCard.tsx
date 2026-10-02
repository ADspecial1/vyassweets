import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { Product } from '../types';
import { formatINR, discountPercent } from '../lib/format';
import { sweetImage } from '../lib/sweetImage';
import { flavourOf } from '../lib/flavour';
import { useCartStore } from '../store/cart';

/* Storefront product card — "Bright Colour" rebrand.
   Bold ink border, a flavour-colour tag + pastel image well, and an "Add +"
   button tinted to the product's flavour. Shared across Home / Category /
   Product / Cart. */

const INK = 'var(--sf-ink)';

export default function ProductCard({ product }: { product: Product }) {
  const addItem = useCartStore((s) => s.addItem);
  const items   = useCartStore((s) => s.items);
  const pct     = discountPercent(product.price, product.mrp);
  const inCart  = items.some((i) => i.productId === product._id);
  const f       = flavourOf(product.name);

  return (
    <div className="sf-card sf-hover overflow-hidden group flex flex-col h-full">
      {/* Image / placeholder */}
      <Link to={`/product/${product.slug}`} className="relative overflow-hidden block" style={{ background: f.tint, borderBottom: `2px solid ${INK}` }}>
        <img
          src={product.images[0] || sweetImage(product.name)}
          alt={product.name}
          loading="lazy"
          className="w-full h-44 object-cover group-hover:scale-[1.06] transition-transform duration-[600ms] ease-out"
        />

        {/* Flavour tag + badges */}
        <span
          className="br-ink-border absolute top-2.5 left-2.5 text-[10px] font-extrabold uppercase"
          style={{ letterSpacing: '0.07em', background: f.color, color: f.on, padding: '4px 10px', borderRadius: 999 }}
        >
          {f.label}
        </span>
        <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1.5">
          {pct >= 5 && (
            <span className="sf-num br-ink-border text-[10px] font-extrabold px-2 py-0.5 rounded-full" style={{ background: 'var(--sf-gold)', color: INK }}>
              {pct}% OFF
            </span>
          )}
          {product.featured && (
            <span className="sf-tag br-ink-border text-[10px] px-2 py-0.5 rounded-full" style={{ background: '#fff', color: INK, letterSpacing: '0.06em' }}>
              Signature
            </span>
          )}
        </div>

        {product.stock === 0 && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(26,20,16,0.55)' }}>
            <span className="sf-tag br-ink-border text-white px-4 py-2 rounded-full" style={{ background: INK, letterSpacing: '0.1em' }}>
              Sold out
            </span>
          </div>
        )}
      </Link>

      {/* Info */}
      <div className="p-3.5 flex flex-col flex-1">
        <Link to={`/product/${product.slug}`} className="flex-1 mb-3">
          <div className="flex items-start gap-2">
            <span className="veg-dot mt-1 shrink-0" aria-label="Vegetarian" title="Pure veg" />
            <h3 className="br-display text-[16px] leading-snug line-clamp-2" style={{ color: INK, fontWeight: 800 }}>
              {product.name}
            </h3>
          </div>
          <p className="sf-tag mt-1.5" style={{ color: 'var(--sf-ink-soft)' }}>
            Net {product.weight}{product.unit}
          </p>
        </Link>

        <div className="flex items-end justify-between gap-2">
          <div className="leading-none">
            <span className="sf-num font-extrabold text-[19px]" style={{ color: INK }}>{formatINR(product.price)}</span>
            {product.mrp > product.price && (
              <span className="sf-num block text-[11px] line-through mt-1" style={{ color: 'var(--sf-ink-soft)' }}>{formatINR(product.mrp)}</span>
            )}
          </div>

          <button
            onClick={(e) => { e.preventDefault(); addItem(product._id); }}
            disabled={product.stock === 0}
            aria-label={inCart ? 'Added to cart' : `Add ${product.name} to cart`}
            className="br-ink-border inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-full transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            style={inCart
              ? { background: 'var(--sf-fl-pista)', color: INK }
              : { background: f.color, color: f.on }}
          >
            {inCart ? <><Check size={13} /> Added</> : <>Add +</>}
          </button>
        </div>
      </div>
    </div>
  );
}
