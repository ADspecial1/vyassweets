/* Vyas — custom bright wordmark + four-flavour dot mark.
   The dot cluster encodes the four flavour-colours the whole shop is built on
   (rose · mango · pista · saffron). Replaces the historic oval logo. */

const DOTS = ['#F5338C', '#FFC22E', '#6DBE45', '#F6921E'];

export function VyasDots({ size = 13, gap = 3 }: { size?: number; gap?: number }) {
  return (
    <span className="grid shrink-0" style={{ gridTemplateColumns: '1fr 1fr', gap }} aria-hidden>
      {DOTS.map((c) => (
        <span key={c} className="br-ink-border" style={{ width: size, height: size, borderRadius: Math.round(size / 3), background: c }} />
      ))}
    </span>
  );
}

export default function VyasMark({
  wordSize = 26,
  dotSize = 13,
  tone = 'ink',
}: { wordSize?: number; dotSize?: number; tone?: 'ink' | 'cream' }) {
  const colour = tone === 'cream' ? 'var(--sf-cream)' : 'var(--sf-ink)';
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="Vyas Sweets">
      <VyasDots size={dotSize} />
      <span className="br-display leading-none" style={{ fontSize: wordSize, color: colour, fontWeight: 800, letterSpacing: '-0.035em' }}>
        Vyas
      </span>
    </span>
  );
}
