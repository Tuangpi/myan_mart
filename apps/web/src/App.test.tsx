import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './App';

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('App', () => {
  it('renders the marketplace heading after the authentication check', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'MyanMart' })).toBeInTheDocument();
  });

  it('redirects an authenticated admin from the root route to the dashboard', async () => {
    window.location.hash = '#/';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/me') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                id: 'admin-1',
                name: 'Admin',
                email: 'admin@example.com',
                phone: null,
                role: 'ADMIN',
                status: 'ACTIVE',
              },
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 },
          }),
        });
      }),
    );

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Admin Dashboard' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/admin');
  });

  it('opens a bookmarked admin management route directly', async () => {
    window.location.hash = '#/admin/products';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/me') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                id: 'admin-1',
                name: 'Admin',
                email: 'admin@example.com',
                phone: null,
                role: 'ADMIN',
                status: 'ACTIVE',
              },
            }),
          });
        }
        if (url.includes('/api/admin/products')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 },
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 },
          }),
        });
      }),
    );

    render(<App />);

    expect(
      await screen.findByText('Moderate products before or after they reach buyers.'),
    ).toBeInTheDocument();
    expect(screen.getByText('No products found.')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/admin/products');
  });
});
