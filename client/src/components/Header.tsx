import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ShoppingBag, User, LogOut, LayoutDashboard,
  Menu, X, ChevronDown, Package, Phone, MapPin, Clock, Star,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/auth';
import { useCartStore } from '../store/cart';
import { logout } from '../api/auth';

/* Storefront header — "Bright Colour" rebrand.
   Cream bar, bold ink borders, the custom four-flavour Vyas mark, and a dark
   "Bag" pill with a pink count badge. */

const INK = 'var(--sf-ink)';
const HOVER = 'hover:bg-[rgba(245,51,140,0.08)]';

const TICKER_ITEMS = [
  { icon: <ShoppingBag size={11} />, text: 'Free delivery above ₹500' },
  { icon: <Star     size={11} />, text: '4.3 · 1,172+ delivery reviews' },
  { icon: <MapPin   size={11} />, text: 'Two shops · Goregaon West & Goregaon East' },
  { icon: <Clock    size={11} />, text: 'Open 8:15 AM daily' },
  { icon: <Phone    size={11} />, text: '+91 98693 13539' },
];

function TopTicker() {
  const doubled = [...TICKER_ITEMS, ...TICKER_ITEMS];
  return (
    <div className="sf-band-dark overflow-hidden py-1.5">
      <div className="animate-marquee whitespace-nowrap flex sf-tag" style={{ animationDuration: '38s', color: 'var(--sf-cream)' }}>
        {doubled.map((item, i) => (
          <span key={i} className="inline-flex items-center gap-2 mx-6">
            <span style={{ color: 'var(--sf-marigold)' }}>{item.icon}</span>
            <span style={{ opacity: 0.88, textTransform: 'none', letterSpacing: '0.02em' }}>{item.text}</span>
            <span className="mx-4" style={{ color: 'var(--sf-fl-rose)' }}>✳</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const NAV = [
  { to: '/category/all', label: 'Shop' },
  { to: '/#shop',        label: 'Shop by colour' },
  { to: '/#watch',       label: 'Watch' },
  { to: '/#spotlight',   label: 'Spotlight' },
  { to: '/#box',         label: 'Gift boxes' },
];

export default function Header() {
  const { user, setUser } = useAuthStore();
  const items    = useCartStore((s) => s.items);
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    setUser(null);
    navigate('/login');
    setMenuOpen(false);
    setDropOpen(false);
  };

  const cartCount = items.reduce((sum, i) => sum + i.qty, 0);
  const isActive  = (path: string) => location.pathname === path;

  return (
    <header
      className="sticky top-0 z-50 transition-all duration-300 sf-body"
      style={{
        background: scrolled ? 'rgba(253,244,228,0.9)' : 'var(--sf-paper)',
        backdropFilter: scrolled ? 'blur(14px)' : undefined,
        WebkitBackdropFilter: scrolled ? 'blur(14px)' : undefined,
        borderBottom: `2px solid ${INK}`,
      }}
    >
      <TopTicker />

      <div className="relative max-w-7xl mx-auto px-4 h-[72px] flex items-center justify-between gap-4">

        {/* Logo — official Vyas oval mark */}
        <Link to="/" className="flex items-center shrink-0 group" onClick={() => setMenuOpen(false)}>
          <img
            src="/vyas-logo.png"
            alt="Vyas Sweets & Dry Fruits — since 1951"
            className="w-auto transition-transform duration-200 group-hover:-translate-y-0.5"
            style={{ height: 60 }}
          />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {NAV.map(({ to, label }) => {
            const active = isActive(to);
            return to.startsWith('/#') ? (
              <a key={to} href={to}
                className={`relative px-3.5 py-2 rounded-full text-sm font-bold transition-colors ${HOVER}`}
                style={{ color: 'var(--sf-ink-soft)' }}>
                {label}
              </a>
            ) : (
              <Link key={to} to={to}
                className={`relative px-3.5 py-2 rounded-full text-sm font-bold transition-colors ${HOVER}`}
                style={{ color: active ? 'var(--sf-fl-rose)' : 'var(--sf-ink-soft)' }}>
                {label}
                {active && <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-[3px] rounded-full" style={{ background: 'var(--sf-fl-rose)' }} />}
              </Link>
            );
          })}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {/* Bag pill */}
          <Link
            to="/cart"
            className="sf-btn sf-btn-dark relative"
            style={{ minHeight: 42, padding: '0 14px 0 16px', fontSize: 14 }}
            aria-label="Open cart"
          >
            <ShoppingBag size={16} />
            <span className="hidden sm:inline">Bag</span>
            <span
              className="sf-num br-ink-border text-[11px] rounded-full min-w-[22px] h-[22px] flex items-center justify-center font-extrabold"
              style={{ background: 'var(--sf-fl-rose)', color: INK }}
            >
              {cartCount > 9 ? '9+' : cartCount}
            </span>
          </Link>

          {/* User dropdown */}
          {user ? (
            <div className="hidden md:block relative">
              <button
                onClick={() => setDropOpen(!dropOpen)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-full transition-colors ${HOVER}`}
              >
                <div className="br-ink-border w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold" style={{ background: 'var(--sf-gold)', color: INK }}>
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm font-bold" style={{ color: INK }}>{user.name.split(' ')[0]}</span>
                <ChevronDown size={13} style={{ color: 'var(--sf-ink-soft)' }} className={`transition-transform duration-200 ${dropOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setDropOpen(false)} />
                  <div className="br-card absolute right-0 top-[calc(100%+8px)] w-52 py-2 z-20 overflow-hidden animate-scale-in">
                    <div className="px-4 py-3" style={{ borderBottom: `2px solid ${INK}` }}>
                      <p className="text-sm font-bold" style={{ color: INK }}>{user.name}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--sf-ink-soft)' }}>{user.email}</p>
                    </div>
                    {user.role === 'admin' && (
                      <Link to="/admin" onClick={() => setDropOpen(false)} className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors font-semibold ${HOVER}`} style={{ color: 'var(--sf-ink-soft)' }}>
                        <LayoutDashboard size={14} /> Admin Panel
                      </Link>
                    )}
                    <Link to="/profile" onClick={() => setDropOpen(false)} className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors font-semibold ${HOVER}`} style={{ color: 'var(--sf-ink-soft)' }}>
                      <User size={14} /> My Profile
                    </Link>
                    <Link to="/orders" onClick={() => setDropOpen(false)} className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors font-semibold ${HOVER}`} style={{ color: 'var(--sf-ink-soft)' }}>
                      <Package size={14} /> My Orders
                    </Link>
                    <button onClick={handleLogout} className={`flex items-center gap-2.5 px-4 py-2.5 text-sm w-full transition-colors font-semibold ${HOVER}`} style={{ color: 'var(--sf-fl-rose)', borderTop: `2px solid ${INK}`, marginTop: 4 }}>
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link to="/login" className={`text-sm font-bold px-3.5 py-2 rounded-full transition-colors ${HOVER}`} style={{ color: 'var(--sf-ink-soft)' }}>
                Login
              </Link>
              <Link to="/register" className="sf-btn sf-btn-primary text-sm" style={{ minHeight: 42, padding: '0 18px' }}>
                Register
              </Link>
            </div>
          )}

          {/* Mobile hamburger */}
          <button
            className={`md:hidden br-ink-border p-2 rounded-full transition-colors ${HOVER}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            style={{ background: '#fff' }}
          >
            {menuOpen ? <X size={20} style={{ color: INK }} /> : <Menu size={20} style={{ color: INK }} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden px-4 py-4 space-y-1 animate-fade-up" style={{ background: 'var(--sf-paper)', borderTop: `2px solid ${INK}` }}>
          {NAV.map(({ to, label }) => to.startsWith('/#') ? (
            <a key={to} href={to} onClick={() => setMenuOpen(false)}
              className="block px-4 py-3 rounded-xl text-sm font-bold" style={{ color: INK }}>
              {label}
            </a>
          ) : (
            <Link key={to} to={to} onClick={() => setMenuOpen(false)}
              className="block px-4 py-3 rounded-xl text-sm font-bold"
              style={{ background: isActive(to) ? 'rgba(245,51,140,0.1)' : 'transparent', color: isActive(to) ? 'var(--sf-fl-rose)' : INK }}>
              {label}
            </Link>
          ))}
          <div className="pt-3 mt-3" style={{ borderTop: `2px solid ${INK}` }}>
            {user ? (
              <>
                <div className="flex items-center gap-3 px-4 py-2 mb-1">
                  <div className="br-ink-border w-9 h-9 rounded-full flex items-center justify-center text-sm font-extrabold" style={{ background: 'var(--sf-gold)', color: INK }}>
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: INK }}>{user.name}</p>
                    <p className="text-xs" style={{ color: 'var(--sf-ink-soft)' }}>{user.email}</p>
                  </div>
                </div>
                {user.role === 'admin' && (
                  <Link to="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold" style={{ color: INK }}>
                    <LayoutDashboard size={14} /> Admin Panel
                  </Link>
                )}
                <Link to="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold" style={{ color: INK }}>
                  <User size={14} /> My Profile
                </Link>
                <Link to="/orders" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold" style={{ color: INK }}>
                  <Package size={14} /> My Orders
                </Link>
                <button onClick={handleLogout} className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold w-full mt-1" style={{ color: 'var(--sf-fl-rose)' }}>
                  <LogOut size={14} /> Sign Out
                </button>
              </>
            ) : (
              <div className="flex gap-3 px-1 pt-1">
                <Link to="/login" onClick={() => setMenuOpen(false)} className="sf-btn sf-btn-ghost flex-1 py-3 text-sm">Login</Link>
                <Link to="/register" onClick={() => setMenuOpen(false)} className="sf-btn sf-btn-primary flex-1 py-3 text-sm">Register</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
