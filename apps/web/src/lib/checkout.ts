import { deliveryAddressSchema, type DeliveryAddress } from '@myanmart/shared';

const deliveryAddressKey = 'myanmart.checkout.delivery-address';

export const emptyDeliveryAddress: DeliveryAddress = {
  recipientName: '',
  phone: '',
  region: '',
  city: '',
  address: '',
  notes: '',
};

export function readCheckoutAddress(): DeliveryAddress | null {
  try {
    const value = window.sessionStorage.getItem(deliveryAddressKey);
    if (!value) return null;
    const parsed = deliveryAddressSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeCheckoutAddress(address: DeliveryAddress): void {
  window.sessionStorage.setItem(deliveryAddressKey, JSON.stringify(address));
}

export function clearCheckoutAddress(): void {
  window.sessionStorage.removeItem(deliveryAddressKey);
}
