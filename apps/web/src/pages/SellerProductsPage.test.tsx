import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SellerProductsPage } from './SellerProductsPage';

const fetchMock = vi.fn();
const products = [
  {
    id: 'p1',
    name: 'Tea',
    slug: 'tea',
    price: 1500,
    stock: 4,
    status: 'DRAFT',
    category: { id: 'c1', name: 'Drinks' },
    images: [],
  },
  {
    id: 'p2',
    name: 'Rice',
    slug: 'rice',
    price: 3000,
    stock: 0,
    status: 'ACTIVE',
    category: null,
    images: [],
  },
];
let storeStatus = 'APPROVED';

beforeEach(() => {
  localStorage.clear();
  storeStatus = 'APPROVED';
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) => {
    const data =
      init?.method === 'PATCH'
        ? products[0]
        : url === '/api/seller/store'
          ? [{ status: storeStatus }]
          : { items: products, page: 1, totalPages: 1, total: 2 };
    return { ok: true, status: 200, json: async () => ({ success: true, data }) };
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('seller products list', () => {
  it('renders a searchable product table with dedicated add and edit routes', async () => {
    render(<SellerProductsPage />);

    expect(await screen.findByRole('table', { name: 'Seller products' })).toBeInTheDocument();
    expect(screen.getByText('1,500 MMK')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add product' })).toHaveAttribute(
      'href',
      '#/seller/products/new',
    );
    expect(screen.getAllByRole('link', { name: 'Edit product' })[0]).toHaveAttribute(
      'href',
      '#/seller/products/p1/edit',
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Search products' }), {
      target: { value: 'rice' },
    });
    expect(screen.queryByText('Tea')).not.toBeInTheDocument();
    expect(screen.getByText('Rice')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Filter products by status' }), {
      target: { value: 'DRAFT' },
    });
    expect(screen.getByText('No products match these filters.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Tea')).toBeInTheDocument();
  });

  it('publishes and archives from the product table, and keeps publishing disabled while pending', async () => {
    render(<SellerProductsPage />);

    expect(await screen.findByRole('button', { name: 'Publish' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/seller/products/p1',
        expect.objectContaining({ body: '{"status":"ACTIVE"}' }),
      ),
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Archive' })[0]!);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/seller/products/p1',
        expect.objectContaining({ body: '{"status":"ARCHIVED"}' }),
      ),
    );

    cleanup();
    storeStatus = 'PENDING';
    render(<SellerProductsPage />);
    expect(await screen.findByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(
      screen.getByText('Your store must be approved before you can publish.'),
    ).toBeInTheDocument();
  });

  it('shows an authentication error', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({ success: false }) });
    render(<SellerProductsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please sign in with a seller account.',
    );
  });
});
