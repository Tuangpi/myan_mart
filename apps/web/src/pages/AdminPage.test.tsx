import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  it('shows priority work, management shortcuts, and grouped workspace sections', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/me') return { ok: false, status: 401, json: async () => ({ success: false, error: { message: 'Unauthenticated' } }) };
      if (url.includes('/api/admin/users')) {
        return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [{ id: 'buyer-1', name: 'Buyer One', email: 'buyer@test.local', role: 'BUYER', adminRole: null, status: 'ACTIVE', stores: [] }], page: 1, pageSize: 100, total: 1, totalPages: 1 } }) };
      }
      if (url.includes('/api/admin/cases') || url.includes('/api/admin/disputes')) {
        return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 0 } }) };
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
      if (url.includes('/api/admin/sellers')) return {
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
      return { ok: true, status: 200, json: async () => ({ success: true, data: { totalSellers: 2, totalProducts: 3, totalOrders: 4, totalRevenue: 5000 } }) };
    });

    render(<AdminPage />);
    expect(await screen.findByText('Needs attention')).toBeInTheDocument();
    expect(screen.getByText('Marketplace health')).toBeInTheDocument();
    expect(screen.getByText('Trust & safety')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Manage buyers' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Manage sellers' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Manage buyers' }));
    expect(await screen.findByText('Buyer One')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'Audit' }));
    expect(await screen.findByText('SELLER_STATUS_UPDATED')).toBeInTheDocument();
    expect(screen.getByText(/store-1/)).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'Reports' }));
    await waitFor(() => expect(screen.getByText('Sellers')).toBeInTheDocument());
    expect(screen.getByText(/5,000/)).toBeInTheDocument();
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
