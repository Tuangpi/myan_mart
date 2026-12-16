import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AuthUser } from '@myanmart/shared';
import { I18nLayout } from './I18nLayout';

const useAuthMock = vi.fn();

vi.mock('../contexts/auth-context', () => ({ useAuth: () => useAuthMock() }));

function user(role: AuthUser['role']): AuthUser {
  return { id: `${role.toLowerCase()}-1`, name: role, email: `${role.toLowerCase()}@example.com`, phone: null, role, status: 'ACTIVE' };
}

beforeEach(() => {
  window.location.hash = '';
  useAuthMock.mockReturnValue({ user: null, loading: false, signOut: vi.fn() });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('I18nLayout navigation', () => {
  it('shows only admin operations navigation to admins and does not fetch their cart', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    useAuthMock.mockReturnValue({ user: user('ADMIN'), loading: false, signOut: vi.fn() });

    render(<I18nLayout><p>Admin content</p></I18nLayout>);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '#/admin');
    expect(screen.queryByRole('link', { name: 'Catalog' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cart' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps buyer and seller navigation available to their matching roles', () => {
    useAuthMock.mockReturnValue({ user: user('SELLER'), loading: false, signOut: vi.fn() });
    const { rerender } = render(<I18nLayout><p>Seller content</p></I18nLayout>);

    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My orders' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Seller products' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Seller orders' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();

    useAuthMock.mockReturnValue({ user: user('BUYER'), loading: false, signOut: vi.fn() });
    rerender(<I18nLayout><p>Buyer content</p></I18nLayout>);

    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My orders' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Seller products' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();
  });
});