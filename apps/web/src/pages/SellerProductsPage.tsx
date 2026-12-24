import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageOff, Plus, Search } from 'lucide-react';
import { useI18n, type Paginated, type ProductStatus } from '@myanmart/shared';
import { I18nLayout } from '../layouts/I18nLayout';
import { ApiRequestError, apiRequest, jsonRequest } from '../lib/api-client';
import { formatMMK } from '../lib/format';
import { AccountPageHeader } from '../components/account-page-header';
import { Alert } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';

function statusVariant(status: string) {
  if (status === 'ACTIVE' || status === 'APPROVED') return 'success' as const;
  if (status === 'ARCHIVED' || status === 'REJECTED' || status === 'SUSPENDED')
    return 'destructive' as const;
  if (status === 'PENDING') return 'warning' as const;
  return 'secondary' as const;
}

interface SellerProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  status: ProductStatus;
  category: { id: string; name: string } | null;
  images: { id: string; imageUrl: string }[];
}

const productStatuses: ProductStatus[] = ['DRAFT', 'ACTIVE', 'ARCHIVED'];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  try {
    return await apiRequest<T>(url, init);
  } catch (error) {
    if (error instanceof ApiRequestError) throw new Error(String(error.status));
    throw error;
  }
}

function SellerProductsContent() {
  const { t } = useI18n();
  const text = (key: string, values?: Record<string, string | number>) =>
    t(`sellerProducts.${key}`, values);
  const [items, setItems] = useState<SellerProduct[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [revision, setRevision] = useState(0);
  const [storeStatus, setStoreStatus] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProductStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([
      api<Paginated<SellerProduct>>(`/api/seller/products?page=${page}&pageSize=12`),
      api<{ status: string }[]>('/api/seller/store'),
    ])
      .then(([products, stores]) => {
        if (cancelled) return;
        setItems(products.items);
        setPages(products.totalPages);
        setTotal(products.total);
        setStoreStatus(stores[0]?.status ?? '');
      })
      .catch((requestError: Error) => {
        if (!cancelled)
          setError(
            requestError.message === '401'
              ? 'signIn'
              : requestError.message === '403'
                ? 'forbidden'
                : 'failed',
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, revision]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleItems = useMemo(
    () =>
      items.filter((product) => {
        const matchesQuery =
          !normalizedQuery ||
          [product.name, product.slug, product.category?.name ?? ''].some((value) =>
            value.toLocaleLowerCase().includes(normalizedQuery),
          );
        return matchesQuery && (statusFilter === 'ALL' || product.status === statusFilter);
      }),
    [items, normalizedQuery, statusFilter],
  );

  const changeStatus = (product: SellerProduct, next: ProductStatus) =>
    void (async () => {
      setBusy(true);
      setError('');
      try {
        await api(`/api/seller/products/${product.id}`, {
          method: 'PATCH',
          ...jsonRequest({ status: next }),
        });
        setRevision((number) => number + 1);
      } catch {
        setError('saveFailed');
      } finally {
        setBusy(false);
      }
    })();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AccountPageHeader
        eyebrow={t('sellerProducts.title')}
        title={text('catalog')}
        description={text('catalogDescription')}
        action={
          <Button asChild disabled={loading || !storeStatus}>
            <Link to="/seller/products/new">
              <Plus className="size-4" />
              {text('addProduct')}
            </Link>
          </Button>
        }
      />
      {error && <Alert variant="destructive">{text(error)}</Alert>}
      {loading ? (
        <div role="status" className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-muted" />
          <div className="h-96 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : (
        <>
          <Alert
            variant={storeStatus === 'APPROVED' ? 'success' : 'default'}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <span>
              {text('storeStatus')}: <strong>{text(storeStatus || 'noStore')}</strong>
            </span>
            {storeStatus !== 'APPROVED' && <span>{text('approvalRequired')}</span>}
          </Alert>

          <section
            aria-label={text('overview')}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Card className="sm:col-span-2 lg:col-span-1">
              <CardContent className="p-5">
                <p className="text-sm font-semibold text-muted-foreground">
                  {text('totalProducts')}
                </p>
                <p className="mt-1 text-3xl font-black tracking-tight">{total}</p>
              </CardContent>
            </Card>
            {productStatuses.map((status) => {
              const count = items.filter((product) => product.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={statusFilter === status}
                  onClick={() => setStatusFilter(statusFilter === status ? 'ALL' : status)}
                  className="rounded-2xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-muted-foreground">{text(status)}</p>
                    <Badge variant={statusVariant(status)}>{count}</Badge>
                  </div>
                  <p className="mt-2 text-2xl font-black tracking-tight">{count}</p>
                </button>
              );
            })}
          </section>

          <section className="space-y-4" aria-label={text('yourProducts')}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h3 className="text-xl font-black tracking-tight">{text('yourProducts')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {text('showing', { count: visibleItems.length, total: items.length })}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    aria-label={text('search')}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={text('searchPlaceholder')}
                    className="pl-9 sm:w-64"
                  />
                </div>
                <Select
                  aria-label={text('filterStatus')}
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as 'ALL' | ProductStatus)}
                  className="sm:w-44"
                >
                  <option value="ALL">{text('allStatuses')}</option>
                  {productStatuses.map((status) => (
                    <option key={status} value={status}>
                      {text(status)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {!items.length ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="font-bold">{text('empty')}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{text('emptyDescription')}</p>
                  <Button asChild className="mt-5" disabled={!storeStatus}>
                    <Link to="/seller/products/new">
                      <Plus className="size-4" />
                      {text('addProduct')}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ) : !visibleItems.length ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="font-bold">{text('noMatches')}</p>
                  <Button
                    className="mt-4"
                    variant="outline"
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('ALL');
                    }}
                  >
                    {text('clearFilters')}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table
                    aria-label={text('productsTable')}
                    className="w-full min-w-[780px] text-left text-sm"
                  >
                    <thead className="border-b bg-muted/60 text-xs font-black tracking-wide text-muted-foreground uppercase">
                      <tr>
                        <th scope="col" className="px-5 py-3.5">
                          {text('product')}
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          {text('category')}
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          {text('price')}
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          {text('stock')}
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          {text('status')}
                        </th>
                        <th scope="col" className="px-5 py-3.5 text-right">
                          {text('actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {visibleItems.map((product) => {
                        const image = product.images[0]?.imageUrl;
                        return (
                          <tr key={product.id} className="align-middle hover:bg-muted/35">
                            <td className="px-5 py-4">
                              <div className="flex min-w-56 items-center gap-3">
                                <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted text-muted-foreground">
                                  {image ? (
                                    <img src={image} alt="" className="size-full object-cover" />
                                  ) : (
                                    <ImageOff className="size-4" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate font-bold">{product.name}</p>
                                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                    {product.slug}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4 text-muted-foreground">
                              {product.category?.name ?? text('noCategory')}
                            </td>
                            <td className="px-5 py-4 whitespace-nowrap font-semibold">
                              {formatMMK(product.price)}
                            </td>
                            <td
                              className={`px-5 py-4 whitespace-nowrap font-semibold ${product.stock === 0 ? 'text-destructive' : ''}`}
                            >
                              {product.stock === 0
                                ? text('outOfStock')
                                : text('stockCount', { count: product.stock })}
                            </td>
                            <td className="px-5 py-4">
                              <Badge variant={statusVariant(product.status)}>
                                {text(product.status)}
                              </Badge>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex min-w-max flex-wrap justify-end gap-2">
                                <Button asChild size="sm" variant="outline">
                                  <Link
                                    to={`/seller/products/${encodeURIComponent(product.id)}/edit`}
                                  >
                                    {text('edit')}
                                  </Link>
                                </Button>
                                {product.status !== 'ACTIVE' && (
                                  <Button
                                    size="sm"
                                    disabled={busy || storeStatus !== 'APPROVED'}
                                    onClick={() => changeStatus(product, 'ACTIVE')}
                                  >
                                    {text('publish')}
                                  </Button>
                                )}
                                {product.status !== 'ARCHIVED' && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() => changeStatus(product, 'ARCHIVED')}
                                  >
                                    {text('archive')}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </section>

          {pages > 1 && (
            <nav aria-label={text('pagination')} className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                disabled={busy || page <= 1}
                onClick={() => setPage((number) => number - 1)}
              >
                {text('previous')}
              </Button>
              <span className="text-sm text-muted-foreground">
                {page} / {pages}
              </span>
              <Button
                variant="outline"
                disabled={busy || page >= pages}
                onClick={() => setPage((number) => number + 1)}
              >
                {text('next')}
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export function SellerProductsPage() {
  return (
    <I18nLayout>
      <SellerProductsContent />
    </I18nLayout>
  );
}
