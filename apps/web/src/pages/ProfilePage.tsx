import { useEffect, useState, type FormEvent } from 'react';
import { useI18n, type AuthUser, type SavedAddress } from '@myanmart/shared';
import { I18nLayout } from '../layouts/I18nLayout';
import { useAuth } from '../contexts/auth-context';
import { AccountPageHeader } from '../components/account-page-header';
import { ApiRequestError, apiRequest, jsonRequest } from '../lib/api-client';
import { Alert } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';

const emptyAddress = { recipientName: '', phone: '', region: '', city: '', address: '', notes: '' };

function ProfileContent() {
  const { t } = useI18n();
  const { user, refresh } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [address, setAddress] = useState(emptyAddress);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(user?.name ?? '');
    setPhone(user?.phone ?? '');
  }, [user]);

  useEffect(() => {
    if (isAdmin) return;

    let cancelled = false;
    apiRequest<SavedAddress[]>('/api/addresses')
      .then((items) => !cancelled && setAddresses(items))
      .catch(() => !cancelled && setError('account.addressLoadFailed'));
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest<AuthUser>('/api/me', {
        method: 'PATCH',
        ...jsonRequest({ name, phone: phone.trim() || null }),
      });
      await refresh();
      setNotice('account.profileSaved');
    } catch {
      setError('account.profileSaveFailed');
    } finally {
      setBusy(false);
    }
  }

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await apiRequest<SavedAddress>(
        editingId ? `/api/addresses/${editingId}` : '/api/addresses',
        {
          method: editingId ? 'PATCH' : 'POST',
          ...jsonRequest(address),
        },
      );
      setAddresses((items) =>
        editingId ? items.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...items],
      );
      setAddress(emptyAddress);
      setEditingId(null);
      setNotice('account.addressSaved');
    } catch {
      setError('account.addressSaveFailed');
    } finally {
      setBusy(false);
    }
  }

  async function removeAddress(id: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest<{ id: string }>(`/api/addresses/${id}`, { method: 'DELETE' });
      setAddresses((items) => items.filter((item) => item.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setAddress(emptyAddress);
      }
      setNotice('account.addressDeleted');
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError && requestError.status === 404
          ? 'account.addressNotFound'
          : 'account.addressDeleteFailed',
      );
    } finally {
      setBusy(false);
    }
  }

  function editAddress(item: SavedAddress) {
    setEditingId(item.id);
    setAddress({
      recipientName: item.recipientName,
      phone: item.phone,
      region: item.region,
      city: item.city,
      address: item.address,
      notes: item.notes ?? '',
    });
    setError('');
    setNotice('');
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <AccountPageHeader
        eyebrow={t('account.title')}
        title={t('account.profile')}
        description={t('account.profileDescription')}
      />
      {error && <Alert variant="destructive">{t(error)}</Alert>}
      {notice && <Alert variant="success">{t(notice)}</Alert>}
      <Card>
        <CardHeader>
          <CardTitle>{t('account.details')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
            <label className="grid gap-1.5">
              <span className="text-sm font-semibold">{t('auth.name')}</span>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('auth.namePlaceholder')}
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-semibold">{t('auth.phone')}</span>
              <Input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                type="tel"
                placeholder={t('auth.phonePlaceholder')}
                minLength={6}
                maxLength={20}
              />
            </label>
            <p>
              <span className="block text-sm text-muted-foreground">{t('auth.email')}</span>
              {user?.email}
            </p>
            <div>
              <span className="block text-sm text-muted-foreground">{t('account.role')}</span>
              <Badge>{user?.role}</Badge>
            </div>
            <Button type="submit" className="w-fit" disabled={busy}>
              {t(busy ? 'common.loading' : 'account.saveProfile')}
            </Button>
          </form>
        </CardContent>
      </Card>
      {user?.store && (
        <Card>
          <CardHeader>
            <CardTitle>{t('account.store')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-semibold">{user.store.name}</p>
            <div className="mt-1">
              <Badge variant="success">{t(`sellerProducts.${user.store.status}`)}</Badge>
            </div>
          </CardContent>
        </Card>
      )}
      {!isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>{t('account.addresses')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {addresses.length ? (
              <ul className="grid gap-3">
                {addresses.map((item) => (
                  <li key={item.id} className="rounded-xl border border-border p-4">
                    <p className="font-bold">
                      {item.recipientName} · {item.phone}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.address}, {item.city}, {item.region}
                    </p>
                    {item.notes && (
                      <p className="mt-1 text-sm text-muted-foreground">{item.notes}</p>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => editAddress(item)}
                        disabled={busy}
                      >
                        {t('common.edit')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => void removeAddress(item.id)}
                        disabled={busy}
                      >
                        {t('common.delete')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('account.noAddresses')}</p>
            )}
            <form
              className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2"
              onSubmit={saveAddress}
            >
              <h3 className="font-bold sm:col-span-2">
                {t(editingId ? 'account.editAddress' : 'account.addAddress')}
              </h3>
              {(['recipientName', 'phone', 'region', 'city'] as const).map((field) => (
                <label key={field} className="grid gap-1.5">
                  <span className="text-sm font-semibold">{t(`checkoutPage.${field}`)}</span>
                  <Input
                    value={address[field]}
                    type={field === 'phone' ? 'tel' : 'text'}
                    onChange={(event) =>
                      setAddress((value) => ({ ...value, [field]: event.target.value }))
                    }
                    placeholder={t(`checkoutPage.${field}Placeholder`)}
                    required
                    minLength={field === 'recipientName' ? 2 : field === 'phone' ? 6 : 1}
                    maxLength={field === 'phone' ? 20 : 100}
                  />
                </label>
              ))}
              <label className="grid gap-1.5 sm:col-span-2">
                <span className="text-sm font-semibold">{t('checkoutPage.address')}</span>
                <Textarea
                  value={address.address}
                  onChange={(event) =>
                    setAddress((value) => ({ ...value, address: event.target.value }))
                  }
                  placeholder={t('checkoutPage.addressPlaceholder')}
                  required
                  minLength={5}
                  maxLength={1000}
                />
              </label>
              <label className="grid gap-1.5 sm:col-span-2">
                <span className="text-sm font-semibold">{t('checkoutPage.notes')}</span>
                <Textarea
                  value={address.notes}
                  onChange={(event) =>
                    setAddress((value) => ({ ...value, notes: event.target.value }))
                  }
                  placeholder={t('checkoutPage.notesPlaceholder')}
                  maxLength={1000}
                />
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={busy}>
                  {t(busy ? 'common.loading' : 'common.save')}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setAddress(emptyAddress);
                    }}
                    disabled={busy}
                  >
                    {t('common.cancel')}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function ProfilePage() {
  return (
    <I18nLayout>
      <ProfileContent />
    </I18nLayout>
  );
}
