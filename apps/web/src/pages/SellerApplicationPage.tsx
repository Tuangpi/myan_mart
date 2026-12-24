import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, type StoreStatus } from '@myanmart/shared';
import { I18nLayout } from '../layouts/I18nLayout';
import { useAuth } from '../contexts/auth-context';
import { ApiRequestError, apiRequest } from '../lib/api-client';
import { AccountPageHeader } from '../components/account-page-header';
import { Alert } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';

type Store = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  status: StoreStatus;
};

function statusVariant(status: StoreStatus) {
  if (status === 'APPROVED') return 'success' as const;
  if (status === 'PENDING') return 'default' as const;
  return 'destructive' as const;
}

function SellerApplicationContent() {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const [stores, setStores] = useState<Store[] | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [nrcNumber, setNrcNumber] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [payoutAccountName, setPayoutAccountName] = useState('');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [nrcFront, setNrcFront] = useState<File | null>(null);
  const [nrcBack, setNrcBack] = useState<File | null>(null);
  const [selfieWithNrc, setSelfieWithNrc] = useState<File | null>(null);
  const [businessRegistration, setBusinessRegistration] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setStores(await apiRequest<Store[]>('/api/seller/store'));
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError && requestError.status === 401
          ? 'errors.unauthorized'
          : 'sellerApplication.loadFailed',
      );
      setStores([]);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!nrcFront || !nrcBack || !selfieWithNrc) {
        throw new Error('Verification documents are required');
      }
      const form = new FormData();
      form.append('name', name);
      form.append('slug', slug);
      form.append('description', description);
      form.append('logoUrl', logoUrl);
      form.append('nrcNumber', nrcNumber);
      form.append('pickupAddress', pickupAddress);
      form.append('payoutAccountName', payoutAccountName);
      form.append('payoutAccountNumber', payoutAccountNumber);
      form.append('nrcFront', nrcFront);
      form.append('nrcBack', nrcBack);
      form.append('selfieWithNrc', selfieWithNrc);
      if (businessRegistration) form.append('businessRegistration', businessRegistration);
      await apiRequest<Store>('/api/seller/apply', { method: 'POST', body: form });
      await refresh();
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError && requestError.status === 409
          ? 'sellerApplication.exists'
          : 'sellerApplication.failed',
      );
    } finally {
      setBusy(false);
    }
  }

  const store = stores?.[0];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <AccountPageHeader
        eyebrow={t('seller.title')}
        title={t('sellerApplication.title')}
        description={t('sellerApplication.description')}
      />
      {error && <Alert variant="destructive">{t(error)}</Alert>}
      {stores === null ? (
        <p className="text-muted-foreground">{t('common.loading')}</p>
      ) : store ? (
        <Card>
          <CardHeader>
            <CardTitle>{store.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              {store.description || t('sellerApplication.noDescription')}
            </p>
            <div className="flex items-center gap-2">
              <span>{t('sellerApplication.status')}:</span>
              <Badge variant={statusVariant(store.status)}>
                {t(`sellerProducts.${store.status}`)}
              </Badge>
            </div>
            {store.status === 'APPROVED' && (
              <Button asChild>
                <Link to="/seller/products">{t('seller.publishProducts')}</Link>
              </Button>
            )}
            {store.status === 'PENDING' && <Alert>{t('sellerApplication.pending')}</Alert>}
            {(store.status === 'REJECTED' || store.status === 'SUSPENDED') && (
              <Alert variant="destructive">{t('sellerApplication.contactSupport')}</Alert>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t('sellerApplication.formTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={submit}>
              <label className="grid gap-1.5">
                <span>{t('seller.storeName')}</span>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('sellerApplication.storeNamePlaceholder')}
                  required
                  minLength={2}
                  maxLength={100}
                />
              </label>
              <label className="grid gap-1.5">
                <span>{t('sellerApplication.slug')}</span>
                <Input
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder={t('sellerApplication.slugPlaceholder')}
                  minLength={2}
                  maxLength={60}
                />
              </label>
              <label className="grid gap-1.5">
                <span>{t('seller.description')}</span>
                <Textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t('sellerApplication.descriptionPlaceholder')}
                  maxLength={1000}
                />
              </label>
              <label className="grid gap-1.5">
                <span>{t('sellerApplication.logoUrl')}</span>
                <Input
                  type="url"
                  value={logoUrl}
                  onChange={(event) => setLogoUrl(event.target.value)}
                  placeholder={t('sellerApplication.logoUrlPlaceholder')}
                  maxLength={500}
                />
              </label>
              <fieldset className="grid gap-4 rounded-xl border border-border p-4">
                <legend className="px-1 font-bold">Seller verification</legend>
                <p className="text-sm text-muted-foreground">
                  Your ID images are private and visible only to authorized verification staff.
                </p>
                <label className="grid gap-1.5">
                  <span>NRC number</span>
                  <Input
                    value={nrcNumber}
                    onChange={(event) => setNrcNumber(event.target.value)}
                    placeholder={t('sellerApplication.nrcNumberPlaceholder')}
                    required
                    minLength={6}
                    maxLength={50}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>Pickup / return address</span>
                  <Textarea
                    value={pickupAddress}
                    onChange={(event) => setPickupAddress(event.target.value)}
                    placeholder={t('sellerApplication.pickupAddressPlaceholder')}
                    required
                    minLength={5}
                    maxLength={1000}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>Payout account holder name</span>
                  <Input
                    value={payoutAccountName}
                    onChange={(event) => setPayoutAccountName(event.target.value)}
                    placeholder={t('sellerApplication.payoutAccountNamePlaceholder')}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>Payout account number</span>
                  <Input
                    value={payoutAccountNumber}
                    onChange={(event) => setPayoutAccountNumber(event.target.value)}
                    placeholder={t('sellerApplication.payoutAccountNumberPlaceholder')}
                    required
                    minLength={4}
                    maxLength={100}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>NRC front image</span>
                  <Input
                    aria-label="NRC front image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => setNrcFront(event.target.files?.[0] ?? null)}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>NRC back image</span>
                  <Input
                    aria-label="NRC back image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => setNrcBack(event.target.files?.[0] ?? null)}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>Selfie holding NRC</span>
                  <Input
                    aria-label="Selfie holding NRC"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => setSelfieWithNrc(event.target.files?.[0] ?? null)}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span>Business registration (optional)</span>
                  <Input
                    aria-label="Business registration"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => setBusinessRegistration(event.target.files?.[0] ?? null)}
                  />
                </label>
              </fieldset>
              <Button type="submit" disabled={busy}>
                {t(busy ? 'auth.loading' : 'sellerApplication.submit')}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function SellerApplicationPage() {
  return (
    <I18nLayout>
      <SellerApplicationContent />
    </I18nLayout>
  );
}
