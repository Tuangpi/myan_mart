import { useEffect, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Banknote,
  ClipboardList,
  FileWarning,
  Gavel,
  RefreshCw,
  ShieldAlert,
  Store,
  UsersRound,
  WalletCards,
} from 'lucide-react';
import { useI18n, type Paginated, type PaymentReviewOrder } from '@myanmart/shared';
import { I18nLayout } from '../layouts/I18nLayout';
import { Badge, type badgeVariants } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { OrderRequestError, requestOrder } from '../lib/orders';

type Seller = { id: string; name: string; status: string; owner: { email: string } };
type Product = { id: string; name: string; status: string; storeName: string };
type Order = { id: string; orderNumber: string; status: string; total: number };
type Audit = { id: string; actor: { email: string } | null; action: string; entityType: string; entityId: string; createdAt: string };
type Report = { totalSellers: number; totalProducts: number; totalOrders: number; totalRevenue: number };
type User = { id: string; name: string; email: string; role: string; adminRole: string | null; status: string; stores: { name: string; status: string }[] };
type Case = { id: string; category: string; description: string; targetType: string; targetId: string; status: string; reporter: { email: string } | null };
type Dispute = { id: string; reason: string; status: string; order: { orderNumber: string; total: number; status: string } };
type Appeal = { id: string; targetType: string; targetId: string; reason: string; status: string; submitter: { email: string } };
type PayoutHold = { id: string; active: boolean; reason: string; store: { id: string; name: string; owner: { email: string } } };
type Overview = { report: Report; users: User[]; sellers: Seller[]; cases: Case[]; disputes: Dispute[] };

type Tab = 'overview' | 'buyers' | 'sellers' | 'products' | 'orders' | 'payments' | 'cases' | 'disputes' | 'appeals' | 'payouts' | 'audit' | 'reports';
type BadgeVariant = NonNullable<Parameters<typeof badgeVariants>[0]>['variant'];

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
  return new Intl.NumberFormat('en-MM', { style: 'currency', currency: 'MMK', maximumFractionDigits: 0 }).format(value);
}

function statusVariant(status: string): BadgeVariant {
  if (['ACTIVE', 'APPROVED', 'VERIFIED', 'RESOLVED', 'RESOLVED_FOR_BUYER', 'RESOLVED_FOR_SELLER', 'ACCEPTED', 'DELIVERED'].includes(status)) return 'success';
  if (['PENDING', 'OPEN', 'UNDER_REVIEW', 'SUBMITTED', 'PAYMENT_SUBMITTED', 'RESTRICTED'].includes(status)) return 'warning';
  if (['BANNED', 'SUSPENDED', 'REJECTED', 'HIDDEN', 'REFUNDED'].includes(status)) return 'destructive';
  return 'outline';
}

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={statusVariant(status)}>{status.replaceAll('_', ' ')}</Badge>;
}

function MetricCard({ label, value, icon: Icon, tone = 'primary' }: { label: string; value: number; icon: ComponentType<{ className?: string }>; tone?: 'primary' | 'warning' | 'danger' }) {
  const toneClass = tone === 'warning' ? 'bg-amber-100 text-amber-800' : tone === 'danger' ? 'bg-red-100 text-red-800' : 'bg-primary/10 text-primary';
  return <Card className="overflow-hidden"><CardContent className="flex items-start justify-between p-5"><div><p className="text-sm font-semibold text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-black tracking-tight">{value}</p></div><span className={`grid size-10 place-items-center rounded-xl ${toneClass}`}><Icon className="size-5" /></span></CardContent></Card>;
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">{children}</CardContent></Card>;
}

function WorkspaceHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h3 className="text-2xl font-black tracking-tight">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>{action}</div>;
}

function AdminPageContent() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('overview');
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
        setOverview({ report: reportData, users: usersData.items, sellers: sellersData, cases: casesData.items, disputes: disputesData.items });
      } else if (tab === 'buyers') setUsers((await requestOrder<Paginated<User>>('/api/admin/users?page=1&pageSize=100')).items);
      else if (tab === 'sellers') setSellers(await requestOrder<Seller[]>('/api/admin/sellers'));
      else if (tab === 'products') setProducts((await requestOrder<{ items: Product[] }>('/api/admin/products?page=1&pageSize=20')).items);
      else if (tab === 'orders') setOrders((await requestOrder<{ items: Order[] }>('/api/admin/orders?page=1&pageSize=20')).items);
      else if (tab === 'payments') setPayments((await requestOrder<Paginated<PaymentReviewOrder>>('/api/admin/payments?page=1&pageSize=20')).items);
      else if (tab === 'cases') setCases((await requestOrder<Paginated<Case>>('/api/admin/cases?page=1&pageSize=20')).items);
      else if (tab === 'disputes') setDisputes((await requestOrder<Paginated<Dispute>>('/api/admin/disputes?page=1&pageSize=20')).items);
      else if (tab === 'appeals') setAppeals((await requestOrder<Paginated<Appeal>>('/api/admin/appeals?page=1&pageSize=20')).items);
      else if (tab === 'payouts') setPayouts((await requestOrder<Paginated<PayoutHold>>('/api/admin/payout-holds?page=1&pageSize=20')).items);
      else if (tab === 'audit') setAudit((await requestOrder<Paginated<Audit>>('/api/admin/audit?page=1&pageSize=20')).items);
      else setReport(await requestOrder<Report>('/api/admin/reports'));
    } catch (err) {
      setError(err instanceof OrderRequestError && [401, 403].includes(err.status) ? 'payment.forbidden' : 'notifications.loadFailed');
    }
  }

  useEffect(() => { void load(); }, [tab]);
  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }
  async function patch(path: string, body: object) { await requestOrder(path, body, undefined, 'PATCH'); await load(); }
  async function userAction(id: string, status: string) { const reason = reasonFor(`${status.toLowerCase()} buyer account`); if (reason) await patch(`/api/admin/users/${id}/status`, { status, reason }); }
  async function sellerAction(id: string, status: string) { const reason = reasonFor(`${status.toLowerCase()} seller`); if (reason) await patch(`/api/admin/sellers/${id}/status`, { status, reason }); }
  async function productAction(id: string, status: string) { const reason = reasonFor(`${status.toLowerCase()} product`); if (reason) await patch(`/api/admin/products/${id}/status`, { status, reason }); }

  const buyers = users?.filter((user) => user.role === 'BUYER') ?? [];
  const pendingSellers = overview?.sellers.filter((seller) => seller.status === 'PENDING') ?? [];
  const openCases = overview?.cases.filter((item) => !['RESOLVED', 'REJECTED'].includes(item.status)) ?? [];
  const openDisputes = overview?.disputes.filter((item) => !['RESOLVED_FOR_BUYER', 'RESOLVED_FOR_SELLER', 'CLOSED'].includes(item.status)) ?? [];
  const tabLabel = (item: Tab) => item === 'overview' ? t('admin.overview') : item === 'buyers' ? t('admin.buyers') : t(`admin.${item}`);

  return <div className="mx-auto max-w-7xl space-y-6">
    <header className="rounded-3xl bg-primary px-5 py-6 text-primary-foreground shadow-sm sm:px-7 sm:py-8"><div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div className="max-w-2xl"><div className="mb-3 flex items-center gap-2 text-sm font-bold text-primary-foreground/75"><BadgeCheck className="size-4" />Marketplace operations</div><h2 className="text-3xl font-black tracking-tight sm:text-4xl">{t('admin.title')} {t('admin.dashboard')}</h2><p className="mt-2 text-sm leading-6 text-primary-foreground/80 sm:text-base">Review the work that keeps your marketplace trusted, moving, and financially healthy.</p></div><div className="flex flex-wrap gap-2"><Button asChild variant="secondary"><Link to="/payments/admin"><WalletCards className="size-4" />{t('payment.adminReview')}</Link></Button><Button type="button" variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" onClick={() => void refresh()} disabled={refreshing}><RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />Refresh</Button></div></div></header>
    <nav className="rounded-2xl border bg-card p-3" aria-label="Admin sections"><div className="flex gap-5 overflow-x-auto pb-1">{navigationGroups.map((group) => <div key={group.label} className="min-w-max"><p className="mb-2 px-1 text-[11px] font-black uppercase tracking-wider text-muted-foreground">{group.label}</p><div className="flex gap-1">{group.items.map((item) => <Button key={item} type="button" size="sm" variant={tab === item ? 'default' : 'ghost'} onClick={() => setTab(item)}>{tabLabel(item)}</Button>)}</div></div>)}</div></nav>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{t(error)}</p>}

    {tab === 'overview' && overview && <><section aria-label="Marketplace priorities" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><MetricCard label={t('admin.pendingSellers')} value={pendingSellers.length} icon={Store} tone="warning" /><MetricCard label={t('admin.openCases')} value={openCases.length} icon={ShieldAlert} tone="danger" /><MetricCard label={t('admin.openDisputes')} value={openDisputes.length} icon={Gavel} tone="warning" /><MetricCard label="Marketplace orders" value={overview.report.totalOrders} icon={ClipboardList} /></section><section className="grid gap-4 xl:grid-cols-5"><Card className="xl:col-span-3"><CardHeader className="flex-row items-center justify-between space-y-0"><div><CardTitle>Needs attention</CardTitle><CardDescription>Start with the items that need a marketplace decision.</CardDescription></div><ShieldAlert className="size-5 text-destructive" /></CardHeader><CardContent className="space-y-3">{pendingSellers.slice(0, 2).map((seller) => <button key={seller.id} type="button" onClick={() => setTab('sellers')} className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800"><Store className="size-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{seller.name}</span><span className="block truncate text-xs text-muted-foreground">{seller.owner.email}</span></span><StatusBadge status={seller.status} /></button>)}{openCases.slice(0, 2).map((item) => <button key={item.id} type="button" onClick={() => setTab('cases')} className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-100 text-red-800"><ShieldAlert className="size-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{item.category}</span><span className="block truncate text-xs text-muted-foreground">{item.description}</span></span><StatusBadge status={item.status} /></button>)}{openDisputes.slice(0, 2).map((item) => <button key={item.id} type="button" onClick={() => setTab('disputes')} className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800"><Gavel className="size-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{item.order.orderNumber}</span><span className="block truncate text-xs text-muted-foreground">{item.reason}</span></span><StatusBadge status={item.status} /></button>)}{!pendingSellers.length && !openCases.length && !openDisputes.length && <p className="py-8 text-center text-sm text-muted-foreground">No urgent marketplace work is waiting.</p>}</CardContent></Card><Card className="xl:col-span-2"><CardHeader><CardTitle>Marketplace health</CardTitle><CardDescription>A high-level view of current marketplace activity.</CardDescription></CardHeader><CardContent className="space-y-5"><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-muted p-3"><p className="text-xs font-semibold text-muted-foreground">Buyers</p><p className="mt-1 text-2xl font-black">{overview.users.filter((user) => user.role === 'BUYER').length}</p></div><div className="rounded-xl bg-muted p-3"><p className="text-xs font-semibold text-muted-foreground">Products</p><p className="mt-1 text-2xl font-black">{overview.report.totalProducts}</p></div><div className="col-span-2 rounded-xl bg-secondary/40 p-4"><p className="text-xs font-semibold text-secondary-foreground">Marketplace revenue</p><p className="mt-1 text-2xl font-black text-secondary-foreground">{formatMoney(overview.report.totalRevenue)}</p></div></div><div><div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground"><span>Operational load</span><span>{pendingSellers.length + openCases.length + openDisputes.length} items</span></div><div className="flex h-2 overflow-hidden rounded-full bg-muted"><span className="bg-amber-400" style={{ width: `${Math.min(pendingSellers.length * 12, 40)}%` }} /><span className="bg-red-500" style={{ width: `${Math.min(openCases.length * 12, 40)}%` }} /><span className="bg-primary" style={{ width: `${Math.min(openDisputes.length * 12, 40)}%` }} /></div></div></CardContent></Card></section><section className="grid gap-4 md:grid-cols-3"><Card><CardHeader><CardTitle>{t('admin.buyerManagement')}</CardTitle><CardDescription>Account restrictions, suspensions, and bans.</CardDescription></CardHeader><CardContent><Button type="button" variant="outline" onClick={() => setTab('buyers')}><UsersRound className="size-4" />{t('admin.manageBuyers')}</Button></CardContent></Card><Card><CardHeader><CardTitle>{t('admin.sellerManagement')}</CardTitle><CardDescription>Approve and monitor marketplace stores.</CardDescription></CardHeader><CardContent><Button type="button" onClick={() => setTab('sellers')}><Store className="size-4" />{t('admin.manageSellers')}</Button></CardContent></Card><Card><CardHeader><CardTitle>Financial review</CardTitle><CardDescription>Verify submitted payments and manage payout holds.</CardDescription></CardHeader><CardContent><Button asChild variant="outline"><Link to="/payments/admin"><Banknote className="size-4" />{t('payment.adminReview')}</Link></Button></CardContent></Card></section></>}

    {tab === 'buyers' && <section className="space-y-4"><WorkspaceHeading title={t('admin.buyerManagement')} description="Manage buyer account access and address marketplace abuse." />{buyers.length ? buyers.map((user) => <Card key={user.id}><CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate font-bold">{user.name}</p><p className="truncate text-sm text-muted-foreground">{user.email}</p></div><StatusBadge status={user.status} /><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void userAction(user.id, 'ACTIVE')}>Reactivate</Button><Button size="sm" variant="outline" onClick={() => void userAction(user.id, 'RESTRICTED')}>Restrict</Button><Button size="sm" variant="outline" onClick={() => void userAction(user.id, 'SUSPENDED')}>{t('admin.suspend')}</Button><Button size="sm" variant="destructive" onClick={() => void userAction(user.id, 'BANNED')}>Ban</Button></div></CardContent></Card>) : <EmptyState>No buyer accounts found.</EmptyState>}</section>}
    {tab === 'sellers' && <section className="space-y-4"><WorkspaceHeading title={t('admin.sellerManagement')} description="Approve applications and respond to stores that violate marketplace rules." />{sellers?.length ? sellers.map((seller) => <Card key={seller.id}><CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate font-bold">{seller.name}</p><p className="truncate text-sm text-muted-foreground">{seller.owner.email}</p></div><StatusBadge status={seller.status} /><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => void sellerAction(seller.id, 'APPROVED')}>{t('admin.approve')}</Button><Button size="sm" variant="outline" onClick={() => void sellerAction(seller.id, 'REJECTED')}>{t('admin.reject')}</Button><Button size="sm" variant="outline" onClick={() => void sellerAction(seller.id, 'SUSPENDED')}>{t('admin.suspend')}</Button><Button size="sm" variant="destructive" onClick={() => void sellerAction(seller.id, 'BANNED')}>Ban</Button></div></CardContent></Card>) : <EmptyState>No seller applications found.</EmptyState>}</section>}
    {tab === 'products' && <section className="space-y-3"><WorkspaceHeading title={t('admin.products')} description="Moderate products before or after they reach buyers." />{products?.length ? products.map((product) => <Card key={product.id}><CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate font-bold">{product.name}</p><p className="truncate text-sm text-muted-foreground">{product.storeName}</p></div><StatusBadge status={product.status} /><div className="flex gap-2"><Button size="sm" onClick={() => void productAction(product.id, 'ACTIVE')}>{t('admin.activate')}</Button><Button size="sm" variant="outline" onClick={() => void productAction(product.id, 'HIDDEN')}>Hide</Button><Button size="sm" variant="destructive" onClick={() => void productAction(product.id, 'REJECTED')}>{t('admin.reject')}</Button></div></CardContent></Card>) : <EmptyState>No products found.</EmptyState>}</section>}
    {tab === 'orders' && <section className="space-y-3"><WorkspaceHeading title={t('admin.orders')} description="Monitor marketplace orders and their current state." />{orders?.length ? orders.map((order) => <Card key={order.id}><CardContent className="flex items-center gap-3 p-5"><ClipboardList className="size-5 text-primary" /><div className="min-w-0 flex-1"><p className="font-bold">{order.orderNumber}</p><p className="text-sm text-muted-foreground">{formatMoney(order.total)}</p></div><StatusBadge status={order.status} /></CardContent></Card>) : <EmptyState>No orders found.</EmptyState>}</section>}
    {tab === 'payments' && <section className="space-y-3"><WorkspaceHeading title={t('admin.payments')} description="Open the payment workspace to verify transfers and record order actions." action={<Button asChild><Link to="/payments/admin"><WalletCards className="size-4" />{t('payment.adminReview')}</Link></Button>} />{payments?.length ? payments.map((payment) => <Card key={payment.orderId}><CardContent className="flex items-center gap-3 p-5"><WalletCards className="size-5 text-primary" /><div className="min-w-0 flex-1"><p className="font-bold">{payment.orderNumber}</p><p className="text-sm text-muted-foreground">{formatMoney(payment.total)}</p></div><StatusBadge status={payment.status} /></CardContent></Card>) : <EmptyState>No payments found.</EmptyState>}</section>}
    {tab === 'cases' && <section className="space-y-3"><WorkspaceHeading title={t('admin.safetyCases')} description="Review reports about scams, unsafe products, and harmful activity." />{cases?.length ? cases.map((item) => <Card key={item.id}><CardContent className="space-y-3 p-5"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{item.category}</p><StatusBadge status={item.status} /></div><p className="text-sm">{item.description}</p><p className="text-xs text-muted-foreground">Target: {item.targetType} {item.targetId} · Reporter: {item.reporter?.email ?? 'anonymous'}</p><Button size="sm" onClick={() => { const reason = reasonFor('resolve report'); if (reason) void patch(`/api/admin/cases/${item.id}`, { status: 'RESOLVED', reason }); }}>Resolve</Button></CardContent></Card>) : <EmptyState>No safety cases found.</EmptyState>}</section>}
    {tab === 'disputes' && <section className="space-y-3"><WorkspaceHeading title={t('admin.disputes')} description="Resolve buyer and seller disputes with an accountable decision." />{disputes?.length ? disputes.map((item) => <Card key={item.id}><CardContent className="space-y-3 p-5"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{item.order.orderNumber}</p><StatusBadge status={item.status} /></div><p className="text-sm">{item.reason}</p><p className="text-xs text-muted-foreground">{item.order.status} · {formatMoney(item.order.total)}</p><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => { const reason = reasonFor('resolve dispute for buyer'); if (reason) void patch(`/api/admin/disputes/${item.id}`, { status: 'RESOLVED_FOR_BUYER', reason }); }}>Resolve for buyer</Button><Button size="sm" variant="outline" onClick={() => { const reason = reasonFor('resolve dispute for seller'); if (reason) void patch(`/api/admin/disputes/${item.id}`, { status: 'RESOLVED_FOR_SELLER', reason }); }}>Resolve for seller</Button></div></CardContent></Card>) : <EmptyState>No disputes found.</EmptyState>}</section>}
    {tab === 'appeals' && <section className="space-y-3"><WorkspaceHeading title={t('admin.appeals')} description="Assess submitted appeals and record the marketplace outcome." />{appeals?.length ? appeals.map((item) => <Card key={item.id}><CardContent className="space-y-3 p-5"><div className="flex items-center justify-between gap-2"><p className="font-bold">{item.submitter.email}</p><StatusBadge status={item.status} /></div><p className="text-sm">{item.reason}</p><p className="text-xs text-muted-foreground">{item.targetType} {item.targetId}</p><Button size="sm" onClick={() => { const reason = reasonFor('accept appeal'); if (reason) void patch(`/api/admin/appeals/${item.id}`, { status: 'ACCEPTED', reason }); }}>Accept</Button></CardContent></Card>) : <EmptyState>No appeals found.</EmptyState>}</section>}
    {tab === 'payouts' && <section className="space-y-3"><WorkspaceHeading title={t('admin.payouts')} description="Review stores whose payouts are currently held." />{payouts?.length ? payouts.map((item) => <Card key={item.id}><CardContent className="space-y-3 p-5"><div className="flex items-center justify-between gap-2"><div><p className="font-bold">{item.store.name}</p><p className="text-sm text-muted-foreground">{item.store.owner.email}</p></div><StatusBadge status={item.active ? 'PAYOUT HELD' : 'RELEASED'} /></div><p className="text-sm">{item.reason}</p>{item.active && <Button size="sm" onClick={() => { const reason = reasonFor('release payout hold'); if (reason) void patch(`/api/admin/stores/${item.store.id}/payout-hold`, { active: false, reason }); }}>Release hold</Button>}</CardContent></Card>) : <EmptyState>No payout holds found.</EmptyState>}</section>}
    {tab === 'audit' && <section className="space-y-3"><WorkspaceHeading title={t('admin.audit')} description="A traceable record of marketplace administration activity." />{audit?.length ? audit.map((entry) => <Card key={entry.id}><CardContent className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:gap-4"><FileWarning className="size-5 text-primary" /><div className="min-w-0 flex-1"><p className="font-bold">{entry.action}</p><p className="text-sm text-muted-foreground">{entry.entityType} {entry.entityId}</p></div><p className="text-xs text-muted-foreground">{entry.actor?.email ?? 'system'} · {new Date(entry.createdAt).toLocaleString()}</p></CardContent></Card>) : <EmptyState>No audit activity found.</EmptyState>}</section>}
    {tab === 'reports' && report && <section className="space-y-4"><WorkspaceHeading title={t('admin.reports')} description="Marketplace totals for operational review." /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label={t('admin.sellers')} value={report.totalSellers} icon={Store} /><MetricCard label={t('admin.products')} value={report.totalProducts} icon={FileWarning} /><MetricCard label={t('admin.orders')} value={report.totalOrders} icon={ClipboardList} /><Card><CardContent className="p-5"><p className="text-sm font-semibold text-muted-foreground">Revenue</p><p className="mt-2 text-2xl font-black tracking-tight">{formatMoney(report.totalRevenue)}</p></CardContent></Card></div></section>}
  </div>;
}

export function AdminPage() {
  return <I18nLayout><AdminPageContent /></I18nLayout>;
}