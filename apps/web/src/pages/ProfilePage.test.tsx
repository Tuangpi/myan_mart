import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';

const fetchMock = vi.fn();
const user = {
  id: 'u1',
  name: 'May',
  email: 'may@example.com',
  phone: '09123456',
  role: 'BUYER',
  status: 'ACTIVE',
};
const address = {
  id: 'a1',
  recipientName: 'May',
  phone: '09123456',
  region: 'Yangon',
  city: 'Hlaing',
  address: '123 Main Street',
  notes: null,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

function response(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () =>
      status < 400
        ? { success: true, data }
        : { success: false, error: { code: 'ERROR', message: 'Error' } },
  });
}

beforeEach(() => {
  window.location.hash = '#/profile';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('profile page', () => {
  it('updates account details and creates a saved delivery address', async () => {
    let addresses: (typeof address)[] = [];
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url === '/api/me')
        return response(init?.method === 'PATCH' ? { ...user, name: 'May Updated' } : user);
      if (url === '/api/addresses' && !init?.method) return response(addresses);
      if (url === '/api/addresses' && init?.method === 'POST') {
        addresses = [address];
        return response(address, 201);
      }
      return response(null, 404);
    });
    render(<App />);
    const name = await screen.findByLabelText('Name');
    expect(name).toHaveAttribute('placeholder', 'Enter your full name');
    expect(screen.getByLabelText('Phone')).toHaveAttribute('placeholder', '09xxxxxxxxx');
    expect(screen.getByLabelText('Recipient name')).toHaveAttribute(
      'placeholder',
      'Example: May Myint',
    );
    expect(screen.getByLabelText('Contact phone')).toHaveAttribute('placeholder', '09xxxxxxxxx');
    expect(screen.getByLabelText('Region / State')).toHaveAttribute(
      'placeholder',
      'Example: Yangon Region',
    );
    expect(screen.getByLabelText('City / Township')).toHaveAttribute(
      'placeholder',
      'Example: Hlaing Township',
    );
    expect(screen.getByLabelText('Street address')).toHaveAttribute(
      'placeholder',
      'Example: No. 123, Main Street',
    );
    expect(screen.getByLabelText('Delivery notes (optional)')).toHaveAttribute(
      'placeholder',
      'Example: Call before delivery',
    );
    fireEvent.change(name, { target: { value: 'May Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('Profile updated.')).toBeInTheDocument();
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/me',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ name: 'May Updated', phone: '09123456' }),
        }),
      ),
    );

    fireEvent.change(screen.getByLabelText('Recipient name'), { target: { value: 'May' } });
    fireEvent.change(screen.getByLabelText('Contact phone'), { target: { value: '09123456' } });
    fireEvent.change(screen.getByLabelText('Region / State'), { target: { value: 'Yangon' } });
    fireEvent.change(screen.getByLabelText('City / Township'), { target: { value: 'Hlaing' } });
    fireEvent.change(screen.getByLabelText('Street address'), {
      target: { value: '123 Main Street' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Address saved.')).toBeInTheDocument();
    expect(screen.getByText('123 Main Street, Hlaing, Yangon')).toBeInTheDocument();
  });

  it('does not show or load delivery addresses for administrators', async () => {
    fetchMock.mockImplementation((url: string) =>
      url === '/api/me' ? response({ ...user, role: 'ADMIN' }) : response(null, 404),
    );

    render(<App />);

    expect(await screen.findByLabelText('Name')).toBeInTheDocument();
    expect(screen.queryByText('Saved addresses')).not.toBeInTheDocument();
    expect(screen.queryByText('You have no saved delivery addresses yet.')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Add delivery address' })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith('/api/addresses');
  });
});
