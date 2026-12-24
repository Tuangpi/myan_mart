import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Landmark, Truck, WalletCards } from 'lucide-react';
import {
  useI18n,
  type CheckoutQuote,
  type OrderResponse,
  type PaymentMethod,
} from '@myanmart/shared';
import { CheckoutProgress } from '../components/CheckoutProgress';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { I18nLayout } from '../layouts/I18nLayout';
import { clearCheckoutAddress, readCheckoutAddress } from '../lib/checkout';
import { formatMMK } from '../lib/format';
import { checkoutErrorKey, requestOrder } from '../lib/orders';
import { OrderSummary } from './CheckoutPage';

const paymentIcons = {
  COD: Truck,
  KBZPAY: WalletCards,
  WAVEPAY: WalletCards,
  BANK_TRANSFER: Landmark,
};

function Confirmation({ order }: { order: OrderResponse }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-3xl">
      <section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-10">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        <h1 className="mt-4 text-3xl font-black text-emerald-950">{t('checkoutPage.success')}</h1>
        <p className="mt-2 text-sm text-emerald-900">{`${t('checkoutPage.orderNumber')}: ${order.orderNumber}`}</p>
        {order.paymentMethod !== 'COD' && (
          <p className="mx-auto mt-4 max-w-lg text-sm text-emerald-900">
            {t('checkoutPage.prepaidNotice')}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to={`/orders/${encodeURIComponent(order.id)}`}>{t('ordersPage.details')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">{t('cart.continueShopping')}</Link>
          </Button>
        </div>
      </section>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {order.sellerGroups.map((group) => (
          <Card key={group.storeId} className="p-5">
            <h2 className="font-black">{group.storeName}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {group.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <span className="sr-only">{`${item.productName} × ${item.quantity} — ${formatMMK(item.subtotal)}`}</span>
                  <span>
                    {item.productName} × {item.quantity}
                  </span>
                  <span>{formatMMK(item.subtotal)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-border pt-3 font-bold">
              {t('cart.subtotal')}: {formatMMK(group.subtotal)}
            </p>
          </Card>
        ))}
      </div>
      <Card className="mt-5 p-5">
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <p>{`${t('checkoutPage.status')}: ${t(`checkoutPage.${order.status}`)}`}</p>
          <p>{`${t('checkout.payment')}: ${t(`checkoutPage.${order.paymentMethod}`)}`}</p>
          <p className="font-black">
            {t('cart.total')}: {formatMMK(order.total)}
          </p>
        </div>
      </Card>
    </div>
  );
}

function PaymentContent() {
  const { t } = useI18n();
  const [address] = useState(readCheckoutAddress);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const submitting = useRef(false);

  useEffect(() => {
    if (!address) {
      window.location.hash = '#/checkout';
      return;
    }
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
  }, [address, reload]);

  useEffect(() => {
    if (
      quote?.availablePaymentMethods.length &&
      !quote.availablePaymentMethods.includes(paymentMethod)
    ) {
      setPaymentMethod(quote.availablePaymentMethods[0]!);
    }
  }, [paymentMethod, quote]);

  if (!address) return null;
  const blocked =
    !quote ||
    quote.cart.items.length === 0 ||
    quote.cart.items.some((item) => !item.available || item.quantity > item.stock) ||
    quote.availablePaymentMethods.length === 0;
  if (order) return <Confirmation order={order} />;
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
          {t('commerce.secureCheckout')}
        </p>
        <h1 className="mt-1 text-3xl font-black">{t('checkout.title')}</h1>
      </div>
      <CheckoutProgress activeStep="payment" />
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
              disabled={busy || loading}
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
                if (submitting.current || blocked) return;
                submitting.current = true;
                setBusy(true);
                setError('');
                requestOrder<OrderResponse>('/api/orders', { address, paymentMethod })
                  .then((data) => {
                    clearCheckoutAddress();
                    setOrder(data);
                  })
                  .catch((err) => {
                    setError(checkoutErrorKey(err));
                    setQuote(null);
                  })
                  .finally(() => {
                    submitting.current = false;
                    setBusy(false);
                  });
              }}
            >
              <fieldset disabled={busy || blocked} className="space-y-5">
                <Card className="p-5 sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                      <CreditCard className="size-5" />
                    </span>
                    <h2 className="text-lg font-black">{t('checkout.payment')}</h2>
                  </div>
                  <div className="mt-5 grid gap-3">
                    <select
                      className="sr-only"
                      value={paymentMethod}
                      aria-label={t('checkout.payment')}
                      onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
                    >
                      {quote.availablePaymentMethods.map((method) => (
                        <option key={method} value={method}>
                          {t(`checkoutPage.${method}`)}
                        </option>
                      ))}
                    </select>
                    {quote.availablePaymentMethods.map((method) => {
                      const Icon = paymentIcons[method];
                      return (
                        <label
                          key={method}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${paymentMethod === method ? 'border-primary bg-secondary/40' : 'border-border hover:bg-muted/60'}`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={method}
                            checked={paymentMethod === method}
                            onChange={() => setPaymentMethod(method)}
                            className="size-4 accent-primary"
                          />
                          <Icon className="size-5 text-primary" />
                          <span>
                            <span className="block text-sm font-bold">
                              {t(`checkoutPage.${method}`)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {method === 'COD'
                                ? t('payment.cod')
                                : t('checkoutPage.prepaidNotice')}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </Card>
                {blocked && (
                  <Card
                    role="alert"
                    className="border-destructive/30 bg-red-50 p-4 text-sm text-red-900"
                  >
                    {quote.availablePaymentMethods.length === 0 ? (
                      <>
                        <p className="font-bold">{t('checkoutPage.noCommonPaymentMethod')}</p>
                        <ul className="mt-3 list-disc space-y-1 pl-5">
                          {quote.paymentCompatibility.sellerGroups.map((group) => (
                            <li key={group.storeId}>
                              {group.storeName}:{' '}
                              {group.supportedMethods.length
                                ? group.supportedMethods
                                    .map((method) => t(`checkoutPage.${method}`))
                                    .join(', ')
                                : t('checkoutPage.noMethodsConfigured')}
                            </li>
                          ))}
                        </ul>
                        <Button asChild variant="outline" size="sm" className="mt-4">
                          <Link to="/cart">{t('checkoutPage.returnToCart')}</Link>
                        </Button>
                      </>
                    ) : (
                      t('checkoutPage.cartChanged')
                    )}
                  </Card>
                )}
                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button asChild type="button" variant="outline" size="lg" className="sm:w-auto">
                    <Link to="/checkout">{t('checkoutPage.backToAddress')}</Link>
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={busy || blocked}
                    aria-label={t(busy ? 'common.loading' : 'checkout.placeOrder')}
                  >
                    {t(busy ? 'common.loading' : 'checkout.placeOrder')}
                    {!busy && <span aria-hidden="true"> · {formatMMK(quote.total)}</span>}
                  </Button>
                </div>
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

export function PaymentPage() {
  return (
    <I18nLayout>
      <PaymentContent />
    </I18nLayout>
  );
}
