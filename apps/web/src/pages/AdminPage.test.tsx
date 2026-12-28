import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminPage } from './AdminPage';

const fetchMock = vi.fn();

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  window.location.hash = '';
});

describe('admin dashboard UI', () => {
  it('shows priority work, a sidebar menu, and management shortcuts', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/me')
        return {
          ok: false,
          status: 401,
          json: async () => ({ success: false, error: { message: 'Unauthenticated' } }),
        };
      if (url.includes('/api/admin/users')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              items: [
                {
                  id: 'buyer-1',
                  name: 'Buyer One',
                  email: 'buyer@test.local',
                  role: 'BUYER',
                  adminRole: null,
                  status: 'ACTIVE',
                  stores: [],
                },
              ],
              page: 1,
              pageSize: 100,
              total: 1,
              totalPages: 1,
            },
          }),
        };
      }
      if (url.includes('/api/admin/cases') || url.includes('/api/admin/disputes')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 0 },
          }),
        };
      }
      if (url.includes('/api/admin/audit')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              items: [
                {
                  id: 'audit-1',
                  actor: { id: 'admin-1', name: 'Admin', email: 'admin@test.local' },
                  action: 'SELLER_STATUS_UPDATED',
                  entityType: 'Store',
                  entityId: 'store-1',
                  createdAt: '2026-10-27T00:00:00Z',
                },
              ],
              page: 1,
              pageSize: 20,
              total: 1,
              totalPages: 1,
            },
          }),
        };
      }
      if (url.includes('/api/admin/reports')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              totalSellers: 2,
              totalProducts: 3,
              totalOrders: 4,
              totalRevenue: 5000,
            },
          }),
        };
      }
      if (url.includes('/api/admin/sellers'))
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [
              {
                id: 'seller-1',
                name: 'Test Store',
                slug: 'test-store',
                status: 'PENDING',
                owner: { id: 'owner-1', name: 'Owner', email: 'owner@test.local' },
              },
            ],
          }),
        };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { totalSellers: 2, totalProducts: 3, totalOrders: 4, totalRevenue: 5000 },
        }),
      };
    });

    render(<AdminPage />);
    expect(await screen.findByText('Needs attention')).toBeInTheDocument();
    expect(screen.getByText('Marketplace health')).toBeInTheDocument();
    expect(screen.getByText('Admin workspace')).toBeInTheDocument();
    expect(screen.getByText('Trust & safety')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Manage buyers' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Manage sellers' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Manage buyers' }));
    expect(await screen.findByText('Buyer One')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('link', { name: 'Audit' }));
    expect(await screen.findByText('SELLER_STATUS_UPDATED')).toBeInTheDocument();
    expect(screen.getByText(/store-1/)).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('link', { name: 'Reports' }));
    await waitFor(() => expect(screen.getByText('Sellers')).toBeInTheDocument());
    expect(screen.getByText(/5,000/)).toBeInTheDocument();
  });

  it('opens the mobile admin menu and closes it after a section is selected', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const paginated = { items: [], page: 1, pageSize: 100, total: 0, totalPages: 0 };
      if (url.includes('/api/admin/reports')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { totalSellers: 0, totalProducts: 0, totalOrders: 0, totalRevenue: 0 },
          }),
        };
      }
      if (url.includes('/api/admin/sellers')) {
        return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: paginated }) };
    });
    render(<AdminPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Admin navigation' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(within(dialog).getByText('Marketplace'));
    fireEvent.click(within(dialog).getByRole('link', { name: 'Buyers' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Admin navigation' })).not.toBeInTheDocument(),
    );
  });

  it('shows seller application details before approval', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/api/admin/sellers')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [
              {
                id: 'seller-1',
                name: 'Mandalay Goods',
                slug: 'mandalay-goods',
                description: 'Handmade local products.',
                logoUrl: 'https://example.test/logo.png',
                status: 'PENDING',
                createdAt: '2026-12-01T00:00:00Z',
                owner: {
                  id: 'owner-1',
                  name: 'May Zin',
                  email: 'may@example.test',
                  phone: '09123456789',
                  role: 'SELLER',
                  status: 'ACTIVE',
                  createdAt: '2026-01-01T00:00:00Z',
                },
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 0 },
        }),
      };
    });
    window.location.hash = '#/admin/sellers';
    render(<AdminPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'View details' }));
    const dialog = screen.getByRole('dialog', { name: 'Seller application details' });
    expect(within(dialog).getByText('Mandalay Goods')).toBeInTheDocument();
    expect(within(dialog).getByText('mandalay-goods')).toBeInTheDocument();
    expect(within(dialog).getByText('Handmade local products.')).toBeInTheDocument();
    expect(within(dialog).getByText('May Zin')).toBeInTheDocument();
    expect(within(dialog).getByText('may@example.test')).toBeInTheDocument();
    expect(within(dialog).getByText('09123456789')).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Close seller application details' }),
    );
    expect(
      screen.queryByRole('dialog', { name: 'Seller application details' }),
    ).not.toBeInTheDocument();
  });

  it('keeps only one navigation group open at a time', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const paginated = { items: [], page: 1, pageSize: 100, total: 0, totalPages: 0 };
      if (url.includes('/api/admin/reports')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { totalSellers: 0, totalProducts: 0, totalOrders: 0, totalRevenue: 0 },
          }),
        };
      }
      if (url.includes('/api/admin/sellers')) {
        return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: paginated }) };
    });
    render(<AdminPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Admin navigation' });
    const detailsFor = (label: string) =>
      within(dialog).getByText(label).closest('details') as HTMLDetailsElement;

    fireEvent.click(within(dialog).getByText('Marketplace'));
    expect(detailsFor('Marketplace').open).toBe(true);
    expect(detailsFor('Finance').open).toBe(false);

    fireEvent.click(within(dialog).getByText('Finance'));
    expect(detailsFor('Finance').open).toBe(true);
    expect(detailsFor('Marketplace').open).toBe(false);

    fireEvent.click(within(dialog).getByText('Finance'));
    expect(detailsFor('Finance').open).toBe(false);
  });

  it('shows product moderation in a searchable, filterable table', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/api/admin/reports')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { totalSellers: 0, totalProducts: 1, totalOrders: 0, totalRevenue: 0 },
          }),
        };
      }
      if (url.includes('/api/admin/sellers'))
        return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
      if (url.includes('/api/admin/products')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              items: [
                {
                  id: 'product-1',
                  name: 'Thanaka Cream',
                  status: 'PENDING_REVIEW',
                  storeName: 'Mandalay Goods',
                  categoryName: 'Beauty',
                  price: 8500,
                  stock: 12,
                  createdAt: '2026-12-01T00:00:00Z',
                  owner: { name: 'Seller One', email: 'seller@test.local' },
                  images: [],
                },
              ],
              page: 1,
              pageSize: 20,
              total: 1,
              totalPages: 1,
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 0 },
        }),
      };
    });
    window.location.hash = '#/admin/products';
    render(<AdminPage />);

    const table = await screen.findByRole('table', { name: 'Products for moderation' });
    expect(window.location.hash).toBe('#/admin/products');
    expect(within(table).getByRole('columnheader', { name: 'Stock' })).toBeInTheDocument();
    expect(within(table).getByText('Thanaka Cream')).toBeInTheDocument();
    expect(within(table).getByText('Mandalay Goods')).toBeInTheDocument();
    expect(within(table).getByText(/8,500/)).toBeInTheDocument();
    const actionMenu = screen
      .getByLabelText('Actions for Thanaka Cream')
      .closest('details') as HTMLDetailsElement;
    expect(actionMenu.open).toBe(false);
    fireEvent.click(screen.getByLabelText('Actions for Thanaka Cream'));
    expect(actionMenu.open).toBe(true);
    expect(screen.getByRole('button', { name: 'Activate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Filter products by status' }), {
      target: { value: 'ACTIVE' },
    });
    expect(screen.getByText('No products match the selected filters.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter products by status' }), {
      target: { value: 'PENDING_REVIEW' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search products' }), {
      target: { value: 'no match' },
    });
    expect(screen.getByText('No products match the selected filters.')).toBeInTheDocument();
  });

  it('shows a forbidden error when admin data cannot be loaded', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ success: false, error: { message: 'Forbidden' } }),
    });
    render(<AdminPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sign in with the required admin or seller role.',
    );
  });
});
