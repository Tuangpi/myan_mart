import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

function response(data: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data }) });
}

beforeEach(() => {
  window.location.hash = '#/settings';
  localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string) =>
    response(url === '/api/me' ? user : { message: 'Logged out' }),
  );
  vi.stubGlobal('fetch', fetchMock);
});

describe('settings page', () => {
  it('switches language and signs out', async () => {
    render(<App />);
    expect(
      await screen.findByText('Choose the language used across MyanMart.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'မြန်မာ' }));
    expect(
      await screen.findByText('MyanMart တစ်လျှောက် အသုံးပြုမည့် ဘာသာစကားကို ရွေးပါ။'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'ထွက်သည်' }).at(-1)!);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/logout',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
