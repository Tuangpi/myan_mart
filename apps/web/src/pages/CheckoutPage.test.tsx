import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CheckoutQuote, OrderResponse } from '@myanmart/shared';
import { App } from '../App';

const fetchMock = vi.fn();
const address = {
  recipientName: 'Buyer One',
  phone: '09123456789',
  region: 'Yangon',
  city: 'Hlaing',
  address: '123 Main Street',
  notes: '',
};
const user = {
  id: 'u1',
  name: 'Buyer',
  email: 'buyer@example.com',
  phone: null,
  role: 'BUYER',
  status: 'ACTIVE',
};
const quote: CheckoutQuote = {
  cart: {
    items: [
      {
        id: 'item',
        productId: 'product',
        name: 'Tea',
        slug: 'tea',
        thumbnailUrl: null,
        storeName: 'Tea shop',
        storeSlug: 'tea-shop',
        quantity: 2,
        stock: 5,
        available: true,
        unitPrice: 1500,
        subtotal: 3000,
      },
    ],
    itemCount: 2,
    subtotal: 3000,
  },
  deliveryFee: 2500,
  total: 5500,
  availablePaymentMethods: ['COD', 'KBZPAY', 'WAVEPAY', 'BANK_TRANSFER'],
  paymentCompatibility: {
    compatible: true,
    sellerGroups: [
      {
        storeId: 'store',
        storeName: 'Tea shop',
        supportedMethods: ['COD', 'KBZPAY', 'WAVEPAY', 'BANK_TRANSFER'],
      },
    ],
  },
};
const order: OrderResponse = {
  canCancel: true,
  id: 'order',
  orderNumber: 'MM-TEST',
  address,
  subtotal: 3000,
  deliveryFee: 2500,
  total: 5500,
  paymentMethod: 'COD',
  paymentStatus: 'PENDING',
  status: 'CONFIRMED',
  createdAt: '2026-10-26T00:00:00Z',
  sellerGroups: [
    {
      storeId: 'store',
      storeName: 'Tea shop',
      storeSlug: 'tea-shop',
      subtotal: 3000,
      items: [
        {
          id: 'line',
          productId: 'product',
          productName: 'Tea',
          unitPrice: 1500,
          quantity: 2,
          subtotal: 3000,
        },
      ],
    },
  ],
};

function response(data: unknown, status = 200) {
  return new Response(
    JSON.stringify(
      status === 200
        ? { success: true, data }
        : { success: false, error: { code: 'ERROR', message: 'Error' } },
    ),
    { status },
  );
}

function mockCheckout() {
  fetchMock.mockImplementation((url: string) =>
    Promise.resolve(
      url === '/api/me'
        ? response(user)
        : url === '/api/addresses'
          ? response([])
          : response(quote),
    ),
  );
}

function fillAddress() {
  const values: Array<[string, string]> = [
    ['Recipient name', address.recipientName],
    ['Contact phone', address.phone],
    ['Region / State', address.region],
    ['City / Township', address.city],
    ['Street address', address.address],
  ];
  for (const [label, value] of values) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  localStorage.clear();
  sessionStorage.clear();
  window.location.hash = '#/checkout';
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.location.hash = '';
});

describe('two-step checkout', () => {
  it('shows delivery address and its order summary before payment', async () => {
    mockCheckout();
    render(<App />);
    expect(await screen.findByLabelText('Recipient name')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Order summary' })).toBeInTheDocument();
    expect(screen.getByText('Total: 5,500 MMK')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue to payment/ })).toBeInTheDocument();
  });

  it('stores a validated delivery address and navigates to payment', async () => {
    mockCheckout();
    render(<App />);
    await screen.findByLabelText('Recipient name');
    fillAddress();
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));
    await waitFor(() => expect(window.location.hash).toBe('#/checkout/payment'));
    expect(
      JSON.parse(sessionStorage.getItem('myanmart.checkout.delivery-address') ?? '{}'),
    ).toEqual(address);
    expect(await screen.findByRole('heading', { name: 'Payment' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Order summary' })).toBeInTheDocument();
  });

  it('redirects direct payment visits without a saved address', async () => {
    window.location.hash = '#/checkout/payment';
    mockCheckout();
    render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/checkout'));
    expect(await screen.findByLabelText('Recipient name')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/checkout',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('submits the stored address and selected payment method only from the payment step', async () => {
    sessionStorage.setItem('myanmart.checkout.delivery-address', JSON.stringify(address));
    window.location.hash = '#/checkout/payment';
    fetchMock.mockImplementation((url: string, init?: RequestInit) =>
      Promise.resolve(
        url === '/api/me'
          ? response(user)
          : url === '/api/orders' && init?.method === 'POST'
            ? response({ ...order, paymentMethod: 'KBZPAY', status: 'PENDING_PAYMENT' })
            : response(quote),
      ),
    );
    render(<App />);
    await screen.findByRole('heading', { name: 'Payment' });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'KBZPAY' } });
    fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
    expect(await screen.findByText('Order placed')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/orders',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ address, paymentMethod: 'KBZPAY' }),
      }),
    );
    expect(sessionStorage.getItem('myanmart.checkout.delivery-address')).toBeNull();
  });

  it('blocks payment when sellers have no common method and identifies their options', async () => {
    sessionStorage.setItem('myanmart.checkout.delivery-address', JSON.stringify(address));
    window.location.hash = '#/checkout/payment';
    const incompatible = {
      ...quote,
      availablePaymentMethods: [],
      paymentCompatibility: {
        compatible: false,
        sellerGroups: [
          { storeId: 'one', storeName: 'COD shop', supportedMethods: ['COD'] },
          { storeId: 'two', storeName: 'KBZ shop', supportedMethods: ['KBZPAY'] },
        ],
      },
    } satisfies CheckoutQuote;
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(url === '/api/me' ? response(user) : response(incompatible)),
    );
    render(<App />);
    expect(
      await screen.findByText('These sellers do not share a payment method.'),
    ).toBeInTheDocument();
    expect(screen.getByText('COD shop: Cash on delivery')).toBeInTheDocument();
    expect(screen.getByText('KBZ shop: KBZPay (manual transfer)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Place order' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Return to cart' })).toHaveAttribute('href', '#/cart');
  });
});
