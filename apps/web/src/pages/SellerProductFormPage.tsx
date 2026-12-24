import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useI18n, type CategoryResponse } from '@myanmart/shared';
import { I18nLayout } from '../layouts/I18nLayout';
import { ApiRequestError, apiRequest, jsonRequest } from '../lib/api-client';
import { AccountPageHeader } from '../components/account-page-header';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';

interface SellerProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  stock: number;
  categoryId: string | null;
}

const empty = { name: '', slug: '', description: '', price: '', stock: '0', categoryId: '' };

function SellerProductFormContent() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { t } = useI18n();
  const text = (key: string) => t(`sellerProducts.${key}`);
  const [form, setForm] = useState(empty);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<CategoryResponse[]>('/api/categories'),
      editing
        ? apiRequest<SellerProduct>(`/api/seller/products/${encodeURIComponent(id!)}`)
        : Promise.resolve(null),
    ])
      .then(([loadedCategories, product]) => {
        if (cancelled) return;
        setCategories(loadedCategories);
        if (product) {
          setForm({
            name: product.name,
            slug: product.slug,
            description: product.description ?? '',
            price: String(product.price),
            stock: String(product.stock),
            categoryId: product.categoryId ?? '',
          });
        }
      })
      .catch((requestError: unknown) => {
        if (cancelled) return;
        setError(
          requestError instanceof ApiRequestError && requestError.status === 404
            ? 'notFound'
            : 'failed',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const product = await apiRequest<SellerProduct>(
        editing ? `/api/seller/products/${id}` : '/api/seller/products',
        {
          method: editing ? 'PATCH' : 'POST',
          ...jsonRequest({
            ...form,
            slug: form.slug || undefined,
            price: Number(form.price),
            stock: Number(form.stock),
            categoryId: form.categoryId || null,
          }),
        },
      );
      if (file) {
        const data = new FormData();
        data.append('image', file);
        await apiRequest(`/api/seller/products/${product.id}/images`, {
          method: 'POST',
          body: data,
        });
      }
      navigate('/seller/products');
    } catch {
      setError('saveFailed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to="/seller/products"
        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="size-4" />
        {text('backToProducts')}
      </Link>
      <AccountPageHeader
        eyebrow={t('sellerProducts.title')}
        title={text(editing ? 'edit' : 'create')}
        description={text('editorDescription')}
      />
      {error && <Alert variant="destructive">{text(error)}</Alert>}
      {loading ? (
        <div role="status" className="h-96 animate-pulse rounded-2xl bg-muted" />
      ) : (
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <form onSubmit={save} className="grid gap-5">
              <div className="grid gap-4 md:grid-cols-2">
                {(['name', 'slug', 'price', 'stock'] as const).map((key) => (
                  <label key={key} className="grid gap-1.5 text-sm font-semibold">
                    {text(key)}
                    <Input
                      value={form[key]}
                      required={key !== 'slug'}
                      type={key === 'price' || key === 'stock' ? 'number' : 'text'}
                      placeholder={text(`${key}Placeholder`)}
                      min={key === 'price' ? 1 : 0}
                      max={key === 'price' || key === 'stock' ? 2147483647 : undefined}
                      minLength={key === 'name' ? 2 : undefined}
                      maxLength={key === 'name' ? 200 : key === 'slug' ? 60 : undefined}
                      pattern={key === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
                      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                    />
                  </label>
                ))}
                <label className="grid gap-1.5 text-sm font-semibold md:col-span-2">
                  {text('description')}
                  <Textarea
                    maxLength={5000}
                    value={form.description}
                    placeholder={text('descriptionPlaceholder')}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-semibold">
                  {text('category')}
                  <Select
                    value={form.categoryId}
                    onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
                  >
                    <option value="">{text('noCategory')}</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="grid gap-1.5 text-sm font-semibold">
                  {text('image')}
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={busy}>
                  {text('save')}
                </Button>
                <Button asChild type="button" variant="ghost" disabled={busy}>
                  <Link to="/seller/products">{text('cancel')}</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function SellerProductFormPage() {
  return (
    <I18nLayout>
      <SellerProductFormContent />
    </I18nLayout>
  );
}
