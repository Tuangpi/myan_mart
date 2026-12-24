import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';

const fetchMock = vi.fn();
const buyer = {
  id: 'u1',
  name: 'May',
  email: 'may@example.com',
  phone: '09123456',
  role: 'BUYER',
  status: 'ACTIVE',
};

function response(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({
      success: status < 400,
      ...(status < 400 ? { data } : { error: { code: 'ERROR', message: 'Error' } }),
    }),
  };
}

beforeEach(() => {
  window.location.hash = '#/seller/apply';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  let applicationSubmitted = false;
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url === '/api/me') return Promise.resolve(response(buyer));
    if (url === '/api/seller/store' && !init?.method)
      return Promise.resolve(
        response(
          applicationSubmitted
            ? [
                {
                  id: 's1',
                  name: 'May Store',
                  slug: 'may-store',
                  description: null,
                  logoUrl: null,
                  status: 'PENDING',
                },
              ]
            : [],
        ),
      );
    if (url === '/api/seller/apply') {
      applicationSubmitted = true;
      return Promise.resolve(
        response(
          {
            id: 's1',
            name: 'May Store',
            slug: 'may-store',
            description: null,
            logoUrl: null,
            status: 'PENDING',
          },
          201,
        ),
      );
    }
    return Promise.resolve(response([]));
  });
});

describe('seller application page', () => {
  it('submits a store application and shows its pending status', async () => {
    render(<App />);
    await screen.findByLabelText('Store name');
    expect(screen.getByLabelText('Store name')).toHaveAttribute(
      'placeholder',
      "Example: May's Market",
    );
    expect(screen.getByLabelText('Store URL name (optional)')).toHaveAttribute(
      'placeholder',
      'example-store',
    );
    expect(screen.getByLabelText('NRC number')).toHaveAttribute(
      'placeholder',
      'Example: 12/ABC(N)123456',
    );
    expect(screen.getByLabelText('Pickup / return address')).toHaveAttribute(
      'placeholder',
      'Example: No. 123, Main Street, Yangon',
    );
    expect(screen.getByLabelText('Payout account holder name')).toHaveAttribute(
      'placeholder',
      'Example: May Myint',
    );
    expect(screen.getByLabelText('Payout account number')).toHaveAttribute(
      'placeholder',
      'Example: 1234567890',
    );
    fireEvent.change(screen.getByLabelText('Store name'), { target: { value: 'May Store' } });
    fireEvent.change(screen.getByLabelText('Store URL name (optional)'), {
      target: { value: 'may-store' },
    });
    fireEvent.change(screen.getByLabelText('NRC number'), { target: { value: '12/ABC(N)123456' } });
    fireEvent.change(screen.getByLabelText('Pickup / return address'), {
      target: { value: '123 Test Street, Yangon' },
    });
    fireEvent.change(screen.getByLabelText('Payout account holder name'), {
      target: { value: 'May' },
    });
    fireEvent.change(screen.getByLabelText('Payout account number'), {
      target: { value: '1234567890' },
    });
    const file = new File(['image'], 'nrc.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('NRC front image'), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText('NRC back image'), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText('Selfie holding NRC'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/seller/apply',
        expect.objectContaining({
          method: 'POST',
          credentials: 'include',
          body: expect.any(FormData),
        }),
      ),
    );
    const applicationRequest = fetchMock.mock.calls.find(([url]) => url === '/api/seller/apply');
    expect(applicationRequest?.[1]?.body).toBeInstanceOf(FormData);
    expect((applicationRequest?.[1]?.body as FormData).get('nrcBack')).toBe(file);
    expect(
      await screen.findByText('Your application is pending administrator review.'),
    ).toBeInTheDocument();
  });
});
