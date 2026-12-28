import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';

const categoryId = '11111111-1111-4111-8111-111111111111';
const fetchMock = vi.fn();

function response(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function product(name: string) {
  return {
    id: name,
    slug: name,
    name,
    price: 12500,
    stock: 3,
    thumbnailUrl: null,
    storeName: 'Yangon shop',
    storeSlug: 'yangon',
    categoryName: 'Food',
  };
}

function productDetail(id: string) {
  return {
    id,
    slug: id,
    name: id,
    description: 'A catalog product',
    price: 12500,
    stock: 3,
    status: 'ACTIVE',
    store: {
      id: 'store-1',
      name: 'Yangon shop',
      slug: 'yangon',
      description: null,
      logoUrl: null,
      status: 'APPROVED',
    },
    category: { id: categoryId, name: 'Food', slug: 'food' },
    images: [],
  };
}

function lastProductRequest(): string {
  return [...fetchMock.mock.calls]
    .reverse()
    .find(([input]) => String(input).startsWith('/api/products'))![0];
}

describe('CatalogPage', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#/';
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (input: string) => {
      if (input === '/api/categories') {
        return response([
          { id: categoryId, name: 'Food', slug: 'food', parentId: null, productCount: 13 },
        ]);
      }
      if (input.startsWith('/api/products/'))
        return response(productDetail(decodeURIComponent(input.split('/').at(-1)!)));
      const params = new URL(input, 'http://localhost').searchParams;
      const name = params.has('categoryId')
        ? 'Filtered tea'
        : params.get('page') === '2'
          ? 'Second tea'
          : 'First tea';
      return response({
        items: [product(name)],
        page: Number(params.get('page')),
        pageSize: 12,
        total: 13,
        totalPages: 2,
      });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    window.location.hash = '';
  });

  it('renders API products, changes pages, and resets pagination on category selection', async () => {
    render(<App />);
    expect(await screen.findByText('First tea')).toBeInTheDocument();
    expect(screen.getByText('12,500 MMK')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Second tea')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/?page=2');
    fireEvent.click(screen.getByRole('link', { name: 'Second tea' }));
    expect(await screen.findByRole('heading', { name: 'Second tea' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Back' })).toHaveAttribute('href', '#/?page=2');
    fireEvent.click(screen.getByRole('link', { name: '← Back' }));
    expect(await screen.findByText('Second tea')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/?page=2');
    fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
      target: { value: categoryId },
    });
    expect(await screen.findByText('Filtered tea')).toBeInTheDocument();
    const params = new URL(lastProductRequest(), 'http://localhost').searchParams;
    expect(params.get('categoryId')).toBe(categoryId);
    expect(params.get('page')).toBe('1');
    expect(window.location.hash).toContain(`categoryId=${categoryId}`);
    expect(window.location.hash).toContain('page=1');
  });

  it('debounces search and sends sort controls to the API', async () => {
    render(<App />);
    await screen.findByText('First tea');
    fetchMock.mockClear();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' tea ' } });
    expect(fetchMock).not.toHaveBeenCalled();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(
      new URL(fetchMock.mock.calls[0]![0], 'http://localhost').searchParams.get('search'),
    ).toBe('tea');
    expect(window.location.hash).toBe('#/?search=tea&page=1');
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'price' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sort order' }));
    await waitFor(() => {
      const params = new URL(lastProductRequest(), 'http://localhost').searchParams;
      expect(params.get('sortBy')).toBe('price');
      expect(params.get('sortOrder')).toBe('asc');
    });
  });

  it('shows empty results and network errors', async () => {
    fetchMock.mockImplementation(async (input: string) =>
      input === '/api/categories'
        ? response([])
        : response({ items: [], page: 1, pageSize: 12, total: 0, totalPages: 0 }),
    );
    render(<App />);
    expect(await screen.findByText('No products match your search.')).toBeInTheDocument();
    fetchMock.mockRejectedValue(new Error('Network unavailable'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'price' },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load');
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  it('switches language immediately and preserves it after remounting', async () => {
    const view = render(<App />);
    await screen.findByText('First tea');
    fireEvent.click(screen.getByRole('button', { name: 'MY' }));
    expect(screen.getByRole('searchbox')).toHaveAttribute('placeholder', 'ထုတ်ကုန်ရှာဖွေရန်...');
    expect(localStorage.getItem('myanmart.locale')).toBe('my');
    view.unmount();
    render(<App />);
    expect(await screen.findByRole('searchbox')).toHaveAttribute(
      'placeholder',
      'ထုတ်ကုန်ရှာဖွေရန်...',
    );
  });

  it('loads bookmarked valid pages and safely falls back from malformed page values', async () => {
    window.location.hash = '#/?page=2';
    const view = render(<App />);
    expect(await screen.findByText('Second tea')).toBeInTheDocument();
    expect(new URL(lastProductRequest(), 'http://localhost').searchParams.get('page')).toBe('2');
    view.unmount();

    window.location.hash = '#/?page=not-a-number';
    render(<App />);
    expect(await screen.findByText('First tea')).toBeInTheDocument();
    expect(new URL(lastProductRequest(), 'http://localhost').searchParams.get('page')).toBe('1');
  });
});
