import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  ClipboardList,
  ChevronDown,
  EllipsisVertical,
  FileWarning,
  Gavel,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ShieldAlert,
  Store,
  UsersRound,
  WalletCards,
  X,
} from 'lucide-react';
import { useI18n, type Paginated, type PaymentReviewOrder } from '@myanmart/shared';
import { I18nLayout } from '../layouts/I18nLayout';
import { Badge, type badgeVariants } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';
import { OrderRequestError, requestOrder } from '../lib/orders';

type Seller = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  pickupAddress: string | null;
  payoutAccountName: string | null;
  payoutAccountMasked: string | null;
  nrcMasked: string | null;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  verificationDocuments: {
    id: string;
    documentType: string;
    label: string;
    url: string;
    reviewNote: string | null;
    reviewedAt: string | null;
    createdAt: string;
  }[];
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    status: string;
    createdAt?: string;
  };
};
type Product = {
  id: string;
  name: string;
  status: string;
  storeName: string;
  categoryName: string;
  price: number;
  stock: number;
  createdAt: string;
  owner: { email: string; name: string };
  images: { id: string; url: string }[];
};
type Order = { id: string; orderNumber: string; status: string; total: number };
type Audit = {
  id: string;
  actor: { email: string } | null;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
};
type Report = {
  totalSellers: number;
  totalProducts: number;
  totalOrders: number;
  totalRevenue: number;
};
type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  adminRole: string | null;
  status: string;
  createdAt?: string;
  stores: { name: string; status: string }[];
};
type Case = {
  id: string;
  category: string;
  description: string;
  targetType: string;
  targetId: string;
  status: string;
  reporter: { email: string } | null;
};
type Dispute = {
  id: string;
  reason: string;
  status: string;
  order: { orderNumber: string; total: number; status: string };
};
type Appeal = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  status: string;
  submitter: { email: string };
};
type PayoutHold = {
  id: string;
  active: boolean;
  reason: string;
  store: { id: string; name: string; owner: { email: string } };
};
type Overview = {
  report: Report;
  users: User[];
  sellers: Seller[];
  cases: Case[];
  disputes: Dispute[];
};

type Tab =
  | 'overview'
  | 'buyers'
  | 'sellers'
  | 'products'
  | 'orders'
  | 'payments'
  | 'cases'
  | 'disputes'
  | 'appeals'
  | 'payouts'
  | 'audit'
  | 'reports';
type BadgeVariant = NonNullable<Parameters<typeof badgeVariants>[0]>['variant'];

const adminTabs: Tab[] = [
  'overview',
  'buyers',
  'sellers',
  'products',
  'orders',
  'payments',
  'cases',
  'disputes',
  'appeals',
  'payouts',
  'audit',
  'reports',
];

const navigationGroups: { label: string; items: Tab[] }[] = [
  { label: 'Workspace', items: ['overview'] },
  { label: 'Marketplace', items: ['buyers', 'sellers', 'products', 'orders'] },
  { label: 'Finance', items: ['payments', 'payouts'] },
  { label: 'Trust & safety', items: ['cases', 'disputes', 'appeals'] },
  { label: 'System', items: ['audit', 'reports'] },
];

function reasonFor(action: string): string | null {
  const value = window.prompt(`Reason for ${action}:`);
  return value?.trim() && value.trim().length >= 3 ? value.trim() : null;
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-MM', {
    style: 'currency',
    currency: 'MMK',
    maximumFractionDigits: 0,
  }).format(value);
}

function statusVariant(status: string): BadgeVariant {
  if (
    [
      'ACTIVE',
      'APPROVED',
      'VERIFIED',
      'RESOLVED',
      'RESOLVED_FOR_BUYER',
      'RESOLVED_FOR_SELLER',
      'ACCEPTED',
      'DELIVERED',
    ].includes(status)
  )
    return 'success';
  if (
    ['PENDING', 'OPEN', 'UNDER_REVIEW', 'SUBMITTED', 'PAYMENT_SUBMITTED', 'RESTRICTED'].includes(
      status,
    )
  )
    return 'warning';
  if (['BANNED', 'SUSPENDED', 'REJECTED', 'HIDDEN', 'REFUNDED'].includes(status))
    return 'destructive';
  return 'outline';
}

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={statusVariant(status)}>{status.replaceAll('_', ' ')}</Badge>;
}

function MetricCard({
  label,
  value,
  icon: Icon,
  tone = 'primary',
}: {
  label: string;
  value: number;
  icon: ComponentType<{ className?: string }>;
  tone?: 'primary' | 'warning' | 'danger';
}) {
  const toneClass =
    tone === 'warning'
      ? 'bg-amber-100 text-amber-800'
      : tone === 'danger'
        ? 'bg-red-100 text-red-800'
        : 'bg-primary/10 text-primary';
  return (
    <Card className="overflow-hidden">
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
        </div>
        <span className={`grid size-10 place-items-center rounded-xl ${toneClass}`}>
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">
        {children}
      </CardContent>
    </Card>
  );
}

function WorkspaceHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h3 className="text-2xl font-black tracking-tight">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function formatDate(value?: string): string {
  return value ? new Date(value).toLocaleDateString() : '—';
}

function AdminDataTable({
  label,
  columns,
  children,
  empty,
  tableClassName = 'min-w-[720px]',
}: {
  label: string;
  columns: string[];
  children: ReactNode;
  empty?: ReactNode;
  tableClassName?: string;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table
          aria-label={label}
          className={`w-full ${tableClassName} border-collapse text-left text-sm`}
        >
          <thead className="border-b bg-muted/60 text-xs font-black uppercase tracking-wide text-muted-foreground">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="whitespace-nowrap px-5 py-3.5">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">{children}</tbody>
        </table>
      </div>
      {empty && (
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {empty}
        </CardContent>
      )}
    </Card>
  );
}

function TableActions({ children }: { children: ReactNode }) {
  return <div className="flex min-w-max flex-wrap justify-end gap-2">{children}</div>;
}

function ProductActions({
  product,
  onAction,
}: {
  product: Product;
  onAction: (id: string, status: string) => Promise<void>;
}) {
  return (
    <details className="relative">
      <summary
        aria-label={`Actions for ${product.name}`}
        className="flex size-8 cursor-pointer list-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <EllipsisVertical className="size-4" />
      </summary>
      <div className="absolute right-0 z-20 mt-1 grid w-32 gap-1 rounded-xl border border-border bg-card p-1.5 shadow-lg">
        <button
          type="button"
          className="rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-muted"
          onClick={() => void onAction(product.id, 'ACTIVE')}
        >
          {'Activate'}
        </button>
        <button
          type="button"
          className="rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-muted"
          onClick={() => void onAction(product.id, 'HIDDEN')}
        >
          Hide
        </button>
        <button
          type="button"
          className="rounded-lg px-3 py-2 text-left text-xs font-semibold text-destructive hover:bg-destructive/10"
          onClick={() => void onAction(product.id, 'REJECTED')}
        >
          Reject
        </button>
      </div>
    </details>
  );
}

function SellerApplicationDetails({ seller, onClose }: { seller: Seller; onClose: () => void }) {
  const verificationDocuments = seller.verificationDocuments ?? [];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Seller application details"
    >
      <Card className="max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto">
        <CardHeader className="flex-row items-start justify-between space-y-0 gap-4">
          <div className="min-w-0">
            <CardTitle>Seller application details</CardTitle>
            <CardDescription>
              Review the store, applicant, and private verification evidence before making a
              decision.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Close seller application details"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center gap-3">
              {seller.logoUrl ? (
                <img
                  src={seller.logoUrl}
                  alt={`${seller.name} logo`}
                  className="size-14 rounded-xl border object-cover"
                />
              ) : (
                <span className="grid size-14 place-items-center rounded-xl bg-muted text-sm font-bold text-muted-foreground">
                  —
                </span>
              )}
              <div className="min-w-0">
                <p className="text-lg font-black">{seller.name}</p>
                <p className="text-sm text-muted-foreground">{seller.slug}</p>
              </div>
              <StatusBadge status={seller.status} />
            </div>
            <div className="rounded-xl bg-muted/60 p-4">
              <p className="text-xs font-black uppercase tracking-wide text-muted-foreground">
                Store description
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm">
                {seller.description || 'No store description was submitted.'}
              </p>
            </div>
          </section>
          <section className="space-y-3">
            <h4 className="font-black">Applicant</h4>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Name</dt>
                <dd className="mt-1 font-semibold">{seller.owner.name}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="mt-1 break-all font-semibold">{seller.owner.email}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="mt-1 font-semibold">{seller.owner.phone || 'Not provided'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Account status</dt>
                <dd className="mt-1">
                  <StatusBadge status={seller.owner.status} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">NRC number</dt>
                <dd className="mt-1 font-semibold">{seller.nrcMasked || 'Not submitted'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Pickup / return address</dt>
                <dd className="mt-1 whitespace-pre-wrap font-semibold">
                  {seller.pickupAddress || 'Not submitted'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Payout account</dt>
                <dd className="mt-1 font-semibold">
                  {seller.payoutAccountName || 'Not submitted'}
                  {seller.payoutAccountMasked ? ` · ${seller.payoutAccountMasked}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Application submitted</dt>
                <dd className="mt-1 font-semibold">{formatDate(seller.createdAt)}</dd>
              </div>
            </dl>
          </section>
          <section className="space-y-3">
            <h4 className="font-black">Private verification documents</h4>
            {verificationDocuments.length ? (
              <ul className="space-y-2">
                {verificationDocuments.map((document) => (
                  <li
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                  >
                    <div>
                      <p className="font-semibold">{document.label}</p>
                      <p className="text-xs text-muted-foreground">
                        Submitted {formatDate(document.createdAt)}
                      </p>
                    </div>
                    <a
                      className="text-sm font-bold text-primary underline"
                      href={document.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open private document
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-destructive">No verification documents submitted.</p>
            )}
          </section>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function adminPath(tab: Tab): string {
  return tab === 'overview' ? '/admin' : `/admin/${tab}`;
}

function AdminNavigation({
  tab,
  tabLabel,
  onNavigate,
}: {
  tab: Tab;
  tabLabel: (item: Tab) => string;
  onNavigate?: () => void;
}) {
  const activeGroup = navigationGroups.find((group) => group.items.includes(tab))?.label ?? null;
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup);

  useEffect(() => {
    setOpenGroup(activeGroup);
  }, [activeGroup]);

  return (
    <nav aria-label="Admin sections" className="space-y-1">
      {navigationGroups.map((group) => {
        const isOverview = group.items[0] === 'overview';
        const isActive = group.items.includes(tab);
        if (isOverview)
          return (
            <Button
              key={group.label}
              asChild
              variant={isActive ? 'default' : 'ghost'}
              className="w-full justify-start"
            >
              <Link to={adminPath('overview')} onClick={onNavigate}>
                <LayoutDashboard className="size-4" />
                {tabLabel('overview')}
              </Link>
            </Button>
          );
        const isOpen = openGroup === group.label;
        return (
          <details key={group.label} open={isOpen} className="group rounded-xl">
            <summary
              className="flex cursor-pointer list-none items-center justify-between rounded-xl px-3 py-2 text-sm font-bold text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={(event) => {
                event.preventDefault();
                setOpenGroup(isOpen ? null : group.label);
              }}
            >
              <span>{group.label}</span>
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-1 grid gap-1 border-l border-border pl-3">
              {group.items.map((item) => (
                <Button
                  key={item}
                  asChild
                  size="sm"
                  variant={tab === item ? 'default' : 'ghost'}
                  className="justify-start"
                >
                  <Link to={adminPath(item)} onClick={onNavigate}>
                    {tabLabel(item)}
                  </Link>
                </Button>
              ))}
            </div>
          </details>
        );
      })}
    </nav>
  );
}

function AdminPageContent() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const section = pathname.split('/')[2];
  const tab: Tab = adminTabs.includes(section as Tab) ? (section as Tab) : 'overview';
  const [overview, setOverview] = useState<Overview | null>(null);
  const [sellers, setSellers] = useState<Seller[] | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [payments, setPayments] = useState<PaymentReviewOrder[] | null>(null);
  const [users, setUsers] = useState<User[] | null>(null);
  const [cases, setCases] = useState<Case[] | null>(null);
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [appeals, setAppeals] = useState<Appeal[] | null>(null);
  const [payouts, setPayouts] = useState<PayoutHold[] | null>(null);
  const [audit, setAudit] = useState<Audit[] | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [productStatus, setProductStatus] = useState('ALL');
  const [buyerSearch, setBuyerSearch] = useState('');
  const [sellerSearch, setSellerSearch] = useState('');
  const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null);

  async function load() {
    setError('');
    try {
      if (tab === 'overview') {
        const [reportData, usersData, sellersData, casesData, disputesData] = await Promise.all([
          requestOrder<Report>('/api/admin/reports'),
          requestOrder<Paginated<User>>('/api/admin/users?page=1&pageSize=100'),
          requestOrder<Seller[]>('/api/admin/sellers'),
          requestOrder<Paginated<Case>>('/api/admin/cases?page=1&pageSize=100'),
          requestOrder<Paginated<Dispute>>('/api/admin/disputes?page=1&pageSize=100'),
        ]);
        setOverview({
          report: reportData,
          users: usersData.items,
          sellers: sellersData,
          cases: casesData.items,
          disputes: disputesData.items,
        });
      } else if (tab === 'buyers')
        setUsers(
          (await requestOrder<Paginated<User>>('/api/admin/users?page=1&pageSize=100')).items,
        );
      else if (tab === 'sellers') setSellers(await requestOrder<Seller[]>('/api/admin/sellers'));
      else if (tab === 'products')
        setProducts(
          (await requestOrder<{ items: Product[] }>('/api/admin/products?page=1&pageSize=20'))
            .items,
        );
      else if (tab === 'orders')
        setOrders(
          (await requestOrder<{ items: Order[] }>('/api/admin/orders?page=1&pageSize=20')).items,
        );
      else if (tab === 'payments')
        setPayments(
          (
            await requestOrder<Paginated<PaymentReviewOrder>>(
              '/api/admin/payments?page=1&pageSize=20',
            )
          ).items,
        );
      else if (tab === 'cases')
        setCases(
          (await requestOrder<Paginated<Case>>('/api/admin/cases?page=1&pageSize=20')).items,
        );
      else if (tab === 'disputes')
        setDisputes(
          (await requestOrder<Paginated<Dispute>>('/api/admin/disputes?page=1&pageSize=20')).items,
        );
      else if (tab === 'appeals')
        setAppeals(
          (await requestOrder<Paginated<Appeal>>('/api/admin/appeals?page=1&pageSize=20')).items,
        );
      else if (tab === 'payouts')
        setPayouts(
          (await requestOrder<Paginated<PayoutHold>>('/api/admin/payout-holds?page=1&pageSize=20'))
            .items,
        );
      else if (tab === 'audit')
        setAudit(
          (await requestOrder<Paginated<Audit>>('/api/admin/audit?page=1&pageSize=20')).items,
        );
      else setReport(await requestOrder<Report>('/api/admin/reports'));
    } catch (err) {
      setError(
        err instanceof OrderRequestError && [401, 403].includes(err.status)
          ? 'payment.forbidden'
          : 'notifications.loadFailed',
      );
    }
  }

  useEffect(() => {
    void load();
  }, [tab]);
  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }
  async function patch(path: string, body: object) {
    await requestOrder(path, body, undefined, 'PATCH');
    await load();
  }
  async function userAction(id: string, status: string) {
    const reason = reasonFor(`${status.toLowerCase()} buyer account`);
    if (reason) await patch(`/api/admin/users/${id}/status`, { status, reason });
  }
  async function sellerAction(id: string, status: string) {
    const reason = reasonFor(`${status.toLowerCase()} seller`);
    if (reason) await patch(`/api/admin/sellers/${id}/status`, { status, reason });
  }
  async function productAction(id: string, status: string) {
    const reason = reasonFor(`${status.toLowerCase()} product`);
    if (reason) await patch(`/api/admin/products/${id}/status`, { status, reason });
  }

  const buyers = users?.filter((user) => user.role === 'BUYER') ?? [];
  const normalizedProductSearch = productSearch.trim().toLocaleLowerCase();
  const visibleProducts =
    products?.filter((product) => {
      const matchesSearch =
        !normalizedProductSearch ||
        [product.name, product.storeName, product.owner?.email, product.categoryName].some(
          (value) => value?.toLocaleLowerCase().includes(normalizedProductSearch),
        );
      return matchesSearch && (productStatus === 'ALL' || product.status === productStatus);
    }) ?? [];
  const normalizedBuyerSearch = buyerSearch.trim().toLocaleLowerCase();
  const visibleBuyers = buyers.filter(
    (buyer) =>
      !normalizedBuyerSearch ||
      [buyer.name, buyer.email].some((value) =>
        value.toLocaleLowerCase().includes(normalizedBuyerSearch),
      ),
  );
  const normalizedSellerSearch = sellerSearch.trim().toLocaleLowerCase();
  const visibleSellers =
    sellers?.filter(
      (seller) =>
        !normalizedSellerSearch ||
        [seller.name, seller.owner.email].some((value) =>
          value.toLocaleLowerCase().includes(normalizedSellerSearch),
        ),
    ) ?? [];
  const pendingSellers = overview?.sellers.filter((seller) => seller.status === 'PENDING') ?? [];
  const openCases =
    overview?.cases.filter((item) => !['RESOLVED', 'REJECTED'].includes(item.status)) ?? [];
  const openDisputes =
    overview?.disputes.filter(
      (item) => !['RESOLVED_FOR_BUYER', 'RESOLVED_FOR_SELLER', 'CLOSED'].includes(item.status),
    ) ?? [];
  const tabLabel = (item: Tab) =>
    item === 'overview'
      ? t('admin.overview')
      : item === 'buyers'
        ? t('admin.buyers')
        : t(`admin.${item}`);
  const closeMobileNavigation = () => setMobileNavOpen(false);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="rounded-3xl bg-primary px-5 py-6 text-primary-foreground shadow-sm sm:px-7 sm:py-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-primary-foreground/75">
              <BadgeCheck className="size-4" />
              Marketplace operations
            </div>
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
              {t('admin.title')} {t('admin.dashboard')}
            </h2>
            <p className="mt-2 text-sm leading-6 text-primary-foreground/80 sm:text-base">
              Review the work that keeps your marketplace trusted, moving, and financially healthy.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link to="/payments/admin">
                <WalletCards className="size-4" />
                {t('payment.adminReview')}
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              onClick={() => void refresh()}
              disabled={refreshing}
            >
              <RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </header>
      <div className="flex items-center justify-between lg:hidden">
        <p className="text-sm font-semibold text-muted-foreground">{tabLabel(tab)}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={mobileNavOpen}
          aria-controls="admin-mobile-navigation"
          onClick={() => setMobileNavOpen(true)}
        >
          <Menu className="size-4" />
          Menu
        </Button>
      </div>
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-foreground/30 p-4 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
        >
          <div
            id="admin-mobile-navigation"
            className="ml-auto flex h-full w-full max-w-xs flex-col rounded-2xl bg-card p-4 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <p className="font-black">Admin menu</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Close menu"
                onClick={closeMobileNavigation}
              >
                <X className="size-4" />
              </Button>
            </div>
            <AdminNavigation tab={tab} tabLabel={tabLabel} onNavigate={closeMobileNavigation} />
          </div>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="hidden self-start rounded-2xl border bg-card p-3 lg:sticky lg:top-28 lg:block">
          <p className="mb-3 px-3 text-[11px] font-black uppercase tracking-wider text-muted-foreground">
            Admin workspace
          </p>
          <AdminNavigation tab={tab} tabLabel={tabLabel} />
        </aside>
        <main className="min-w-0 space-y-6">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {t(error)}
            </p>
          )}

          {tab === 'overview' && overview && (
            <>
              <section
                aria-label="Marketplace priorities"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                <MetricCard
                  label={t('admin.pendingSellers')}
                  value={pendingSellers.length}
                  icon={Store}
                  tone="warning"
                />
                <MetricCard
                  label={t('admin.openCases')}
                  value={openCases.length}
                  icon={ShieldAlert}
                  tone="danger"
                />
                <MetricCard
                  label={t('admin.openDisputes')}
                  value={openDisputes.length}
                  icon={Gavel}
                  tone="warning"
                />
                <MetricCard
                  label="Marketplace orders"
                  value={overview.report.totalOrders}
                  icon={ClipboardList}
                />
              </section>
              <section className="grid gap-4 xl:grid-cols-5">
                <Card className="xl:col-span-3">
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle>Needs attention</CardTitle>
                      <CardDescription>
                        Start with the items that need a marketplace decision.
                      </CardDescription>
                    </div>
                    <ShieldAlert className="size-5 text-destructive" />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {pendingSellers.slice(0, 2).map((seller) => (
                      <button
                        key={seller.id}
                        type="button"
                        onClick={() => navigate('/admin/sellers')}
                        className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800">
                          <Store className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{seller.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {seller.owner.email}
                          </span>
                        </span>
                        <StatusBadge status={seller.status} />
                      </button>
                    ))}
                    {openCases.slice(0, 2).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate('/admin/cases')}
                        className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-100 text-red-800">
                          <ShieldAlert className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{item.category}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.description}
                          </span>
                        </span>
                        <StatusBadge status={item.status} />
                      </button>
                    ))}
                    {openDisputes.slice(0, 2).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate('/admin/disputes')}
                        className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800">
                          <Gavel className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">
                            {item.order.orderNumber}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.reason}
                          </span>
                        </span>
                        <StatusBadge status={item.status} />
                      </button>
                    ))}
                    {!pendingSellers.length && !openCases.length && !openDisputes.length && (
                      <p className="py-8 text-center text-sm text-muted-foreground">
                        No urgent marketplace work is waiting.
                      </p>
                    )}
                  </CardContent>
                </Card>
                <Card className="xl:col-span-2">
                  <CardHeader>
                    <CardTitle>Marketplace health</CardTitle>
                    <CardDescription>
                      A high-level view of current marketplace activity.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-muted p-3">
                        <p className="text-xs font-semibold text-muted-foreground">Buyers</p>
                        <p className="mt-1 text-2xl font-black">
                          {overview.users.filter((user) => user.role === 'BUYER').length}
                        </p>
                      </div>
                      <div className="rounded-xl bg-muted p-3">
                        <p className="text-xs font-semibold text-muted-foreground">Products</p>
                        <p className="mt-1 text-2xl font-black">{overview.report.totalProducts}</p>
                      </div>
                      <div className="rounded-xl bg-muted p-3">
                        <p className="text-xs font-semibold text-muted-foreground">Sellers</p>
                        <p className="mt-1 text-2xl font-black">{overview.report.totalSellers}</p>
                      </div>
                      <div className="rounded-xl bg-muted p-3">
                        <p className="text-xs font-semibold text-muted-foreground">Orders</p>
                        <p className="mt-1 text-2xl font-black">{overview.report.totalOrders}</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Button asChild variant="outline" className="w-full justify-between">
                        <Link to="/admin/buyers">
                          {t('admin.manageBuyers')}
                          <UsersRound className="size-4" />
                        </Link>
                      </Button>
                      <Button asChild variant="outline" className="w-full justify-between">
                        <Link to="/admin/sellers">
                          {t('admin.manageSellers')}
                          <Store className="size-4" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </section>
            </>
          )}

          {tab === 'buyers' && (
            <section className="space-y-4">
              <WorkspaceHeading
                title={t('admin.buyerManagement')}
                description="Manage buyer account access and address marketplace abuse."
                action={
                  <Input
                    aria-label="Search buyers"
                    value={buyerSearch}
                    onChange={(event) => setBuyerSearch(event.target.value)}
                    placeholder="Search name or email"
                    className="sm:w-64"
                  />
                }
              />
              {buyers.length ? (
                <AdminDataTable
                  label="Buyer accounts"
                  columns={['Buyer', 'Account status', 'Stores', 'Joined', 'Actions']}
                  empty={visibleBuyers.length ? undefined : 'No buyers match this search.'}
                >
                  {visibleBuyers.map((user) => (
                    <tr key={user.id} className="align-middle hover:bg-muted/40">
                      <td className="px-5 py-4">
                        <p className="font-bold">{user.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{user.email}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={user.status} />
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">{user.stores.length}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-muted-foreground">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <TableActions>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void userAction(user.id, 'ACTIVE')}
                          >
                            Reactivate
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void userAction(user.id, 'RESTRICTED')}
                          >
                            Restrict
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void userAction(user.id, 'SUSPENDED')}
                          >
                            {t('admin.suspend')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void userAction(user.id, 'BANNED')}
                          >
                            Ban
                          </Button>
                        </TableActions>
                      </td>
                    </tr>
                  ))}
                </AdminDataTable>
              ) : (
                <EmptyState>No buyer accounts found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'sellers' && (
            <section className="space-y-4">
              <WorkspaceHeading
                title={t('admin.sellerManagement')}
                description="Review store applications and respond to stores that violate marketplace rules."
                action={
                  <Input
                    aria-label="Search sellers"
                    value={sellerSearch}
                    onChange={(event) => setSellerSearch(event.target.value)}
                    placeholder="Search store or owner"
                    className="sm:w-64"
                  />
                }
              />
              {sellers?.length ? (
                <AdminDataTable
                  label="Seller stores"
                  columns={['Store', 'Owner', 'Status', 'Applied', 'Actions']}
                  empty={visibleSellers.length ? undefined : 'No sellers match this search.'}
                >
                  {visibleSellers.map((seller) => (
                    <tr key={seller.id} className="align-middle hover:bg-muted/40">
                      <td className="px-5 py-4 font-bold">{seller.name}</td>
                      <td className="px-5 py-4 text-muted-foreground">{seller.owner.email}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={seller.status} />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-muted-foreground">
                        {formatDate(seller.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <TableActions>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedSeller(seller)}
                          >
                            View details
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => void sellerAction(seller.id, 'APPROVED')}
                          >
                            {t('admin.approve')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void sellerAction(seller.id, 'REJECTED')}
                          >
                            {t('admin.reject')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void sellerAction(seller.id, 'SUSPENDED')}
                          >
                            {t('admin.suspend')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void sellerAction(seller.id, 'BANNED')}
                          >
                            Ban
                          </Button>
                        </TableActions>
                      </td>
                    </tr>
                  ))}
                </AdminDataTable>
              ) : (
                <EmptyState>No seller applications found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'products' && (
            <section className="space-y-4">
              <WorkspaceHeading
                title={t('admin.products')}
                description="Moderate products before or after they reach buyers."
                action={
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      aria-label="Search products"
                      value={productSearch}
                      onChange={(event) => setProductSearch(event.target.value)}
                      placeholder="Search product, store, seller"
                      className="sm:w-64"
                    />
                    <Select
                      aria-label="Filter products by status"
                      value={productStatus}
                      onChange={(event) => setProductStatus(event.target.value)}
                      className="sm:w-44"
                    >
                      <option value="ALL">All statuses</option>
                      <option value="PENDING_REVIEW">Pending review</option>
                      <option value="ACTIVE">Active</option>
                      <option value="HIDDEN">Hidden</option>
                      <option value="REJECTED">Rejected</option>
                      <option value="DRAFT">Draft</option>
                      <option value="ARCHIVED">Archived</option>
                    </Select>
                  </div>
                }
              />
              {products?.length ? (
                <AdminDataTable
                  label="Products for moderation"
                  columns={[
                    'Product',
                    'Store / seller',
                    'Category',
                    'Price',
                    'Stock',
                    'Status',
                    'Created',
                    'Actions',
                  ]}
                  tableClassName="min-w-[640px]"
                  empty={
                    visibleProducts.length ? undefined : 'No products match the selected filters.'
                  }
                >
                  {visibleProducts.map((product) => (
                    <tr key={product.id} className="align-middle hover:bg-muted/40">
                      <td className="px-5 py-4">
                        <div className="flex min-w-52 items-center gap-3">
                          {product.images[0]?.url ? (
                            <img
                              src={product.images[0].url}
                              alt=""
                              className="size-10 rounded-lg border object-cover"
                            />
                          ) : (
                            <span className="grid size-10 place-items-center rounded-lg bg-muted text-xs font-bold text-muted-foreground">
                              —
                            </span>
                          )}
                          <p className="max-w-48 truncate font-bold">{product.name}</p>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold">{product.storeName}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {product.owner?.email ?? '—'}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">{product.categoryName}</td>
                      <td className="px-5 py-4 whitespace-nowrap font-semibold">
                        {formatMoney(product.price)}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">{product.stock}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={product.status} />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-muted-foreground">
                        {formatDate(product.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <ProductActions product={product} onAction={productAction} />
                      </td>
                    </tr>
                  ))}
                </AdminDataTable>
              ) : (
                <EmptyState>No products found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'orders' && (
            <section className="space-y-4">
              <WorkspaceHeading
                title={t('admin.orders')}
                description="Monitor marketplace orders and their current state."
              />
              {orders?.length ? (
                <AdminDataTable label="Marketplace orders" columns={['Order', 'Total', 'Status']}>
                  {orders.map((order) => (
                    <tr key={order.id} className="align-middle hover:bg-muted/40">
                      <td className="px-5 py-4">
                        <p className="font-bold">{order.orderNumber}</p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap font-semibold">
                        {formatMoney(order.total)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  ))}
                </AdminDataTable>
              ) : (
                <EmptyState>No orders found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'payments' && (
            <section className="space-y-3">
              <WorkspaceHeading
                title={t('admin.payments')}
                description="Open the payment workspace to verify transfers and record order actions."
                action={
                  <Button asChild>
                    <Link to="/payments/admin">
                      <WalletCards className="size-4" />
                      {t('payment.adminReview')}
                    </Link>
                  </Button>
                }
              />
              {payments?.length ? (
                payments.map((payment) => (
                  <Card key={payment.orderId}>
                    <CardContent className="flex items-center gap-3 p-5">
                      <WalletCards className="size-5 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{payment.orderNumber}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatMoney(payment.total)}
                        </p>
                      </div>
                      <StatusBadge status={payment.status} />
                    </CardContent>
                  </Card>
                ))
              ) : (
                <EmptyState>No payments found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'cases' && (
            <section className="space-y-3">
              <WorkspaceHeading
                title={t('admin.safetyCases')}
                description="Review reports about scams, unsafe products, and harmful activity."
              />
              {cases?.length ? (
                cases.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="space-y-3 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold">{item.category}</p>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="text-sm">{item.description}</p>
                      <p className="text-xs text-muted-foreground">
                        Target: {item.targetType} {item.targetId} · Reporter:{' '}
                        {item.reporter?.email ?? 'anonymous'}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => {
                          const reason = reasonFor('resolve report');
                          if (reason)
                            void patch(`/api/admin/cases/${item.id}`, {
                              status: 'RESOLVED',
                              reason,
                            });
                        }}
                      >
                        Resolve
                      </Button>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <EmptyState>No safety cases found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'disputes' && (
            <section className="space-y-3">
              <WorkspaceHeading
                title={t('admin.disputes')}
                description="Resolve buyer and seller disputes with an accountable decision."
              />
              {disputes?.length ? (
                disputes.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="space-y-3 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold">{item.order.orderNumber}</p>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="text-sm">{item.reason}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.order.status} · {formatMoney(item.order.total)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            const reason = reasonFor('resolve dispute for buyer');
                            if (reason)
                              void patch(`/api/admin/disputes/${item.id}`, {
                                status: 'RESOLVED_FOR_BUYER',
                                reason,
                              });
                          }}
                        >
                          Resolve for buyer
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const reason = reasonFor('resolve dispute for seller');
                            if (reason)
                              void patch(`/api/admin/disputes/${item.id}`, {
                                status: 'RESOLVED_FOR_SELLER',
                                reason,
                              });
                          }}
                        >
                          Resolve for seller
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <EmptyState>No disputes found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'appeals' && (
            <section className="space-y-3">
              <WorkspaceHeading
                title={t('admin.appeals')}
                description="Assess submitted appeals and record the marketplace outcome."
              />
              {appeals?.length ? (
                appeals.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">{item.submitter.email}</p>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="text-sm">{item.reason}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.targetType} {item.targetId}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => {
                          const reason = reasonFor('accept appeal');
                          if (reason)
                            void patch(`/api/admin/appeals/${item.id}`, {
                              status: 'ACCEPTED',
                              reason,
                            });
                        }}
                      >
                        Accept
                      </Button>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <EmptyState>No appeals found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'payouts' && (
            <section className="space-y-3">
              <WorkspaceHeading
                title={t('admin.payouts')}
                description="Review stores whose payouts are currently held."
              />
              {payouts?.length ? (
                payouts.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold">{item.store.name}</p>
                          <p className="text-sm text-muted-foreground">{item.store.owner.email}</p>
                        </div>
                        <StatusBadge status={item.active ? 'PAYOUT HELD' : 'RELEASED'} />
                      </div>
                      <p className="text-sm">{item.reason}</p>
                      {item.active && (
                        <Button
                          size="sm"
                          onClick={() => {
                            const reason = reasonFor('release payout hold');
                            if (reason)
                              void patch(`/api/admin/stores/${item.store.id}/payout-hold`, {
                                active: false,
                                reason,
                              });
                          }}
                        >
                          Release hold
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))
              ) : (
                <EmptyState>No payout holds found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'audit' && (
            <section className="space-y-3">
              <WorkspaceHeading
                title={t('admin.audit')}
                description="A traceable record of marketplace administration activity."
              />
              {audit?.length ? (
                audit.map((entry) => (
                  <Card key={entry.id}>
                    <CardContent className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:gap-4">
                      <FileWarning className="size-5 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{entry.action}</p>
                        <p className="text-sm text-muted-foreground">
                          {entry.entityType} {entry.entityId}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {entry.actor?.email ?? 'system'} ·{' '}
                        {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <EmptyState>No audit activity found.</EmptyState>
              )}
            </section>
          )}
          {tab === 'reports' && report && (
            <section className="space-y-4">
              <WorkspaceHeading
                title={t('admin.reports')}
                description="Marketplace totals for operational review."
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard label={t('admin.sellers')} value={report.totalSellers} icon={Store} />
                <MetricCard
                  label={t('admin.products')}
                  value={report.totalProducts}
                  icon={FileWarning}
                />
                <MetricCard
                  label={t('admin.orders')}
                  value={report.totalOrders}
                  icon={ClipboardList}
                />
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm font-semibold text-muted-foreground">Revenue</p>
                    <p className="mt-2 text-2xl font-black tracking-tight">
                      {formatMoney(report.totalRevenue)}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </section>
          )}
        </main>
      </div>
      {selectedSeller && (
        <SellerApplicationDetails seller={selectedSeller} onClose={() => setSelectedSeller(null)} />
      )}
    </div>
  );
}

export function AdminPage() {
  return (
    <I18nLayout>
      <AdminPageContent />
    </I18nLayout>
  );
}
