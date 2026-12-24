import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AuthUser } from '@myanmart/shared';
import { I18nLayout } from './I18nLayout';

const useAuthMock = vi.fn();

vi.mock('../contexts/auth-context', () => ({ useAuth: () => useAuthMock() }));

function user(role: AuthUser['role']): AuthUser {
  return {
    id: `${role.toLowerCase()}-1`,
    name: role,
    email: `${role.toLowerCase()}@example.com`,
    phone: null,
    role,
    status: 'ACTIVE',
  };
}

beforeEach(() => {
  window.location.hash = '';
  window.localStorage.clear();
  useAuthMock.mockReturnValue({ user: null, loading: false, signOut: vi.fn() });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  window.location.hash = '';
  window.localStorage.clear();
});

describe('I18nLayout navigation', () => {
  it('shows only admin operations navigation to admins and does not fetch their cart', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    useAuthMock.mockReturnValue({ user: user('ADMIN'), loading: false, signOut: vi.fn() });

    render(
      <I18nLayout>
        <p>Admin content</p>
      </I18nLayout>,
    );

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '#/admin');
    expect(screen.queryByRole('link', { name: 'Catalog' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cart' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Operations navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin payments' })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('switches a seller account between seller and buyer workspaces', () => {
    useAuthMock.mockReturnValue({ user: user('SELLER'), loading: false, signOut: vi.fn() });
    render(
      <I18nLayout>
        <p>Seller content</p>
      </I18nLayout>,
    );

    expect(screen.getByRole('link', { name: 'Seller products' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Seller orders' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Catalog' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Account menu'));
    fireEvent.click(screen.getByRole('button', { name: 'Switch to buyer mode' }));

    expect(window.location.hash).toBe('#/');
    expect(window.localStorage.getItem('myanmart.workspace-mode.seller-1')).toBe('BUYER');
    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My orders' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Seller products' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to seller mode' }));

    expect(window.location.hash).toBe('#/seller/products');
    expect(window.localStorage.getItem('myanmart.workspace-mode.seller-1')).toBe('SELLER');
    expect(screen.getByRole('link', { name: 'Seller products' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Catalog' })).not.toBeInTheDocument();
  });

  it('keeps buyer navigation and the seller application link for buyer accounts', () => {
    useAuthMock.mockReturnValue({ user: user('BUYER'), loading: false, signOut: vi.fn() });
    render(
      <I18nLayout>
        <p>Buyer content</p>
      </I18nLayout>,
    );

    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My orders' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Seller products' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Account menu'));
    expect(screen.getByRole('link', { name: 'Become a seller' })).toBeInTheDocument();
  });

  it('closes the account menu when clicking outside it or pressing Escape', async () => {
    useAuthMock.mockReturnValue({ user: user('BUYER'), loading: false, signOut: vi.fn() });
    render(
      <I18nLayout>
        <button type="button">Outside area</button>
      </I18nLayout>,
    );

    const menuButton = screen.getByLabelText('Account menu');
    const menu = menuButton.closest('details')!;
    fireEvent.click(menuButton);
    await waitFor(() => expect(menu).toHaveAttribute('open'));

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside area' }));
    await waitFor(() => expect(menu).not.toHaveAttribute('open'));

    fireEvent.click(menuButton);
    await waitFor(() => expect(menu).toHaveAttribute('open'));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(menu).not.toHaveAttribute('open'));
  });
});
