import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SellerProductFormPage } from './SellerProductFormPage';

const fetchMock = vi.fn();
const product = {
  id: 'p1',
  name: 'Tea',
  slug: 'tea',
  description: '',
  price: 1500,
  stock: 4,
  categoryId: null,
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) => {
    const data =
      url === '/api/categories'
        ? [{ id: 'c1', name: 'Drinks', slug: 'drinks' }]
        : init?.method === 'POST' || init?.method === 'PATCH'
          ? product
          : product;
    return { ok: true, status: 200, json: async () => ({ success: true, data }) };
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('seller product form', () => {
  it('creates a product with an image and returns to the list', async () => {
    render(<SellerProductFormPage />);

    expect(await screen.findByRole('heading', { name: 'Create product' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Example: Green tea');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New tea' } });
    fireEvent.change(screen.getByLabelText('Price (MMK)'), { target: { value: '2500' } });
    fireEvent.change(screen.getByLabelText('Image (PNG, JPEG or WebP)'), {
      target: { files: [new File(['image'], 'tea.png', { type: 'image/png' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save product' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/seller/products',
        expect.objectContaining({ method: 'POST', body: expect.stringContaining('"price":2500') }),
      ),
    );
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/seller/products/p1/images',
        expect.objectContaining({ method: 'POST', body: expect.any(FormData) }),
      ),
    );
    expect(window.location.hash).toBe('#/seller/products');
  });

  it('loads an existing product into its edit form and saves the update', async () => {
    render(
      <MemoryRouter initialEntries={['/seller/products/p1/edit']}>
        <Routes>
          <Route path="/seller/products/:id/edit" element={<SellerProductFormPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Edit product' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Tea');
    fireEvent.change(screen.getByLabelText('Stock'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/seller/products/p1',
        expect.objectContaining({ method: 'PATCH', body: expect.stringContaining('"stock":12') }),
      ),
    );
  });
});
