import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import {
  deliveryAddressSchema,
  useI18n,
  type CheckoutQuote,
  type SavedAddress,
} from '@myanmart/shared';
import { CheckoutProgress } from '../components/CheckoutProgress';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { I18nLayout } from '../layouts/I18nLayout';
import { emptyDeliveryAddress, readCheckoutAddress, writeCheckoutAddress } from '../lib/checkout';
import { formatMMK } from '../lib/format';
import { checkoutErrorKey, requestOrder } from '../lib/orders';
import { apiRequest } from '../lib/api-client';
import { useAuth } from '../contexts/auth-context';

const fields = ['recipientName', 'phone', 'region', 'city', 'address', 'notes'] as const;

export function OrderSummary({ quote }: { quote: CheckoutQuote }) {
  const { t } = useI18n();
  return (
    <Card className="p-5">
      <p className="sr-only">{`${t('checkoutPage.deliveryFee')}: ${formatMMK(quote.deliveryFee)}`}</p>
      <p className="sr-only">{`${t('cart.total')}: ${formatMMK(quote.total)}`}</p>
      <h2 className="text-lg font-black">{t('checkout.orderSummary')}</h2>
      <ul className="mt-4 space-y-3">
        {quote.cart.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {item.name} <span className="text-muted-foreground">× {item.quantity}</span>
              </span>
              <span className="text-xs text-muted-foreground">{item.storeName}</span>
            </span>
            <span className="shrink-0 font-semibold">{formatMMK(item.subtotal)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
        <div className="flex justify-between text-muted-foreground">
          <span>{t('cart.subtotal')}</span>
          <span>{formatMMK(quote.cart.subtotal)}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>{t('checkoutPage.deliveryFee')}</span>
          <span>{formatMMK(quote.deliveryFee)}</span>
        </div>
        <div className="flex justify-between pt-2 text-base font-black">
          <span>{t('cart.total')}</span>
          <span>{formatMMK(quote.total)}</span>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        {t('checkoutPage.priceNotice')}
      </p>
    </Card>
  );
}

function CheckoutContent() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(
    () => readCheckoutAddress() ?? emptyDeliveryAddress,
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setQuote(null);
    setError('');
    requestOrder<CheckoutQuote>('/api/checkout', undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setQuote(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(checkoutErrorKey(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    apiRequest<SavedAddress[]>('/api/addresses')
      .then((items) => {
        if (!cancelled && Array.isArray(items)) setSavedAddresses(items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  const blocked =
    !quote ||
    quote.cart.items.length === 0 ||
    quote.cart.items.some((item) => !item.available || item.quantity > item.stock);
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
          {t('commerce.secureCheckout')}
        </p>
        <h1 className="mt-1 text-3xl font-black">{t('checkout.title')}</h1>
      </div>
      <CheckoutProgress activeStep="address" />
      {loading && (
        <p role="status" className="py-12 text-center text-muted-foreground">
          {t('common.loading')}
        </p>
      )}
      {error && (
        <Card role="alert" className="border-destructive/30 bg-red-50 p-4 text-red-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{t(error)}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setReload((value) => value + 1)}
            >
              {t('cart.retry')}
            </Button>
          </div>
        </Card>
      )}
      {quote &&
        (quote.cart.items.length === 0 ? (
          <Card className="p-10 text-center">
            <h2 className="text-xl font-black">{t('cart.noItems')}</h2>
            <Button asChild className="mt-5">
              <Link to="/">{t('cart.continueShopping')}</Link>
            </Button>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                if (blocked) return;
                const parsed = deliveryAddressSchema.safeParse(deliveryAddress);
                if (!parsed.success) {
                  setError('checkoutPage.invalid');
                  return;
                }
                writeCheckoutAddress(parsed.data);
                window.location.hash = '#/checkout/payment';
              }}
            >
              <fieldset disabled={blocked} className="space-y-5">
                <Card className="p-5 sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                      <MapPin className="size-5" />
                    </span>
                    <h2 className="text-lg font-black">{t('checkout.address')}</h2>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {savedAddresses.length > 0 && (
                      <label className="grid gap-1.5 sm:col-span-2">
                        <span className="text-sm font-semibold">{t('account.savedAddress')}</span>
                        <select
                          className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
                          value={selectedAddressId}
                          onChange={(event) => {
                            const selected = savedAddresses.find(
                              (item) => item.id === event.target.value,
                            );
                            setSelectedAddressId(event.target.value);
                            if (selected)
                              setDeliveryAddress({
                                recipientName: selected.recipientName,
                                phone: selected.phone,
                                region: selected.region,
                                city: selected.city,
                                address: selected.address,
                                notes: selected.notes ?? '',
                              });
                          }}
                        >
                          <option value="">{t('account.newAddress')}</option>
                          {savedAddresses.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.recipientName} — {item.city}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {fields.map((field) => (
                      <label
                        key={field}
                        className={field === 'address' || field === 'notes' ? 'sm:col-span-2' : ''}
                      >
                        <span className="mb-1.5 block text-sm font-semibold">
                          {t(`checkoutPage.${field}`)}
                        </span>
                        <Input
                          name={field}
                          type={field === 'phone' ? 'tel' : 'text'}
                          value={deliveryAddress[field]}
                          onChange={(event) =>
                            setDeliveryAddress((value) => ({
                              ...value,
                              [field]: event.target.value,
                            }))
                          }
                          placeholder={t(`checkoutPage.${field}Placeholder`)}
                          required={field !== 'notes'}
                          minLength={
                            field === 'recipientName'
                              ? 2
                              : field === 'phone'
                                ? 6
                                : field === 'address'
                                  ? 5
                                  : 1
                          }
                          maxLength={
                            field === 'phone'
                              ? 20
                              : field === 'address' || field === 'notes'
                                ? 1000
                                : 100
                          }
                        />
                      </label>
                    ))}
                  </div>
                </Card>
                {blocked && (
                  <Card
                    role="alert"
                    className="border-destructive/30 bg-red-50 p-4 text-sm text-red-900"
                  >
                    {t('checkoutPage.cartChanged')}
                  </Card>
                )}
                <Button type="submit" size="lg" className="w-full" disabled={blocked}>
                  {t('checkoutPage.continueToPayment')}
                  {quote && <span aria-hidden="true"> · {formatMMK(quote.total)}</span>}
                </Button>
              </fieldset>
            </form>
            <aside className="h-fit lg:sticky lg:top-28">
              <OrderSummary quote={quote} />
            </aside>
          </div>
        ))}
    </div>
  );
}

export function CheckoutPage() {
  return (
    <I18nLayout>
      <CheckoutContent />
    </I18nLayout>
  );
}
