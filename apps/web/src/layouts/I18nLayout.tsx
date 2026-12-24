import { I18nProvider, useI18n } from '@myanmart/shared';
import {
  ShoppingBag,
  Package,
  Store,
  ClipboardList,
  LayoutDashboard,
  UserRound,
  Truck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HashRouter, Link, useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';
import { useAuth } from '../contexts/auth-context';
import { CART_UPDATED_EVENT } from '../lib/cart-events';
import { readGuestCart } from '../lib/guest-cart';
import { requestCart } from '../lib/cart';

type WorkspaceMode = 'BUYER' | 'SELLER';

function workspaceStorageKey(userId: string): string {
  return `myanmart.workspace-mode.${userId}`;
}

function readWorkspaceMode(userId: string, role: string): WorkspaceMode {
  if (role !== 'SELLER') return 'BUYER';
  try {
    return window.localStorage.getItem(workspaceStorageKey(userId)) === 'BUYER'
      ? 'BUYER'
      : 'SELLER';
  } catch {
    return 'SELLER';
  }
}

function saveWorkspaceMode(userId: string, mode: WorkspaceMode): void {
  try {
    window.localStorage.setItem(workspaceStorageKey(userId), mode);
  } catch {
    // Ignore unavailable browser storage.
  }
}

export function I18nLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <I18nLayoutWithRouter>{children}</I18nLayoutWithRouter>
    </I18nProvider>
  );
}

function I18nLayoutWithRouter({ children }: { children: React.ReactNode }) {
  const hasRouter = useInRouterContext();
  return hasRouter ? (
    <I18nLayoutInner>{children}</I18nLayoutInner>
  ) : (
    <HashRouter>
      <I18nLayoutInner>{children}</I18nLayoutInner>
    </HashRouter>
  );
}

function I18nLayoutInner({ children }: { children: React.ReactNode }) {
  const { locale, setLocale, t } = useI18n();
  const { user, loading, signOut } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDetailsElement>(null);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() =>
    user ? readWorkspaceMode(user.id, user.role) : 'BUYER',
  );
  const { pathname: path } = useLocation();
  const navigate = useNavigate();
  const navItems = [
    { to: '/', label: t('sellerProducts.catalog'), icon: ShoppingBag, active: path === '/' },
    { to: '/cart', label: t('cart.title'), icon: Package, active: path === '/cart' },
    {
      to: '/orders',
      label: t('ordersPage.title'),
      icon: ClipboardList,
      active: path.startsWith('/orders'),
    },
    {
      to: '/seller/products',
      label: t('sellerProducts.title'),
      icon: Store,
      active: path.startsWith('/seller/products'),
    },
    {
      to: '/seller/orders',
      label: t('fulfillment.title'),
      icon: ClipboardList,
      active: path.startsWith('/seller/orders'),
    },
    {
      to: '/admin',
      label: t('admin.dashboard'),
      icon: LayoutDashboard,
      active: path.startsWith('/admin'),
    },
  ];

  const visibleNavItems = navItems.filter((item) => {
    if (user?.role === 'ADMIN') return item.to === '/admin';
    if (item.to.startsWith('/seller')) return user?.role === 'SELLER' && workspaceMode === 'SELLER';
    if (item.to === '/admin') return false;
    if (item.to === '/orders') return !!user && workspaceMode === 'BUYER';
    if (item.to === '/cart') return workspaceMode === 'BUYER';
    return workspaceMode === 'BUYER';
  });

  function switchWorkspace() {
    if (!user || user.role !== 'SELLER') return;
    const nextMode: WorkspaceMode = workspaceMode === 'BUYER' ? 'SELLER' : 'BUYER';
    saveWorkspaceMode(user.id, nextMode);
    setWorkspaceMode(nextMode);
    navigate(nextMode === 'SELLER' ? '/seller/products' : '/');
  }

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  useEffect(() => {
    setWorkspaceMode(user ? readWorkspaceMode(user.id, user.role) : 'BUYER');
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutsidePointerDown = (event: PointerEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointerDown);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointerDown);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    const refreshCartCount = () => {
      if (!user) {
        if (!cancelled)
          setCartCount(readGuestCart().reduce((total, entry) => total + entry.quantity, 0));
        return;
      }
      if (user.role === 'ADMIN' || workspaceMode === 'SELLER') {
        if (!cancelled) setCartCount(0);
        return;
      }
      void requestCart()
        .then((cart) => {
          if (!cancelled) setCartCount(cart.itemCount);
        })
        .catch(() => {
          if (!cancelled) setCartCount(0);
        });
    };
    refreshCartCount();
    window.addEventListener(CART_UPDATED_EVENT, refreshCartCount);
    return () => {
      cancelled = true;
      window.removeEventListener(CART_UPDATED_EVENT, refreshCartCount);
    };
  }, [loading, user, workspaceMode]);

  return (
    <main className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="mr-auto flex items-center gap-2 text-xl font-black tracking-tight text-foreground"
          >
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-xl bg-primary text-sm text-primary-foreground"
            >
              M
            </span>
            <h1>{t('app.name')}</h1>
          </Link>
          <nav
            className="order-3 flex w-full gap-1 overflow-x-auto pb-1 sm:order-none sm:w-auto sm:pb-0"
            aria-label="Primary navigation"
          >
            {visibleNavItems.map(({ to, label, icon: Icon, active }) => (
              <Link
                key={to}
                to={to}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-secondary text-secondary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span className="relative">
                  <Icon className="size-4" />
                  {to === '/cart' && cartCount > 0 && (
                    <span className="absolute -right-2 -top-2 grid size-4 place-items-center rounded-full bg-primary text-[9px] font-black text-primary-foreground">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            ))}
          </nav>
          {!loading &&
            (user ? (
              <details
                ref={accountMenuRef}
                open={accountMenuOpen}
                onToggle={(event) => setAccountMenuOpen(event.currentTarget.open)}
                className="relative"
              >
                <summary
                  className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
                  aria-label={t('account.menu')}
                >
                  <UserRound className="size-5" />
                  <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
                </summary>
                <div className="absolute right-0 top-11 z-30 grid w-52 gap-1 rounded-xl border border-border bg-card p-2 shadow-lg">
                  <Link className="rounded-lg px-3 py-2 text-sm hover:bg-muted" to="/profile">
                    {t('account.profile')}
                  </Link>
                  <Link className="rounded-lg px-3 py-2 text-sm hover:bg-muted" to="/settings">
                    {t('account.settings')}
                  </Link>
                  {user.role === 'SELLER' && (
                    <button
                      type="button"
                      className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={switchWorkspace}
                    >
                      {workspaceMode === 'BUYER'
                        ? t('account.switchToSeller')
                        : t('account.switchToBuyer')}
                    </button>
                  )}
                  {user.role === 'BUYER' && (
                    <Link
                      className="rounded-lg px-3 py-2 text-sm hover:bg-muted"
                      to="/seller/apply"
                    >
                      {t('account.becomeSeller')}
                    </Link>
                  )}
                  <button
                    type="button"
                    className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                    onClick={() => void handleSignOut()}
                  >
                    {t('auth.signOut')}
                  </button>
                </div>
              </details>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild size="sm" variant="ghost">
                  <Link to="/sign-in">{t('auth.signIn')}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/sign-up">{t('auth.signUp')}</Link>
                </Button>
              </div>
            ))}
          <div className="flex rounded-lg border border-border bg-card p-1">
            <Button
              type="button"
              size="sm"
              variant={locale === 'en' ? 'default' : 'ghost'}
              onClick={() => setLocale('en')}
            >
              EN
            </Button>
            <Button
              type="button"
              size="sm"
              variant={locale === 'my' ? 'default' : 'ghost'}
              onClick={() => setLocale('my')}
            >
              MY
            </Button>
          </div>
        </div>
        <div className="border-t border-border/70 bg-card/80">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-center text-xs font-semibold text-muted-foreground sm:px-6 lg:px-8">
            <Truck className="size-3.5 text-primary" />
            <span>{t('commerce.trustBar')}</span>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {children}
      </section>

      <footer className="mt-8 border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
        {t('app.tagline')}
      </footer>
    </main>
  );
}
