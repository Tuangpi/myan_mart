import { PAYMENT_METHODS, type PaymentMethod, type SellerPaymentSettings } from '@myanmart/shared';

type StorePaymentFields = {
  enabledPaymentMethods: unknown;
  paymentInstructions: unknown;
};

const prepaidMethods = ['KBZPAY', 'WAVEPAY', 'BANK_TRANSFER'] as const;

export function storePaymentSettings(store: StorePaymentFields): SellerPaymentSettings {
  const storedMethods = Array.isArray(store.enabledPaymentMethods)
    ? store.enabledPaymentMethods
    : ['COD'];
  const enabledMethods = PAYMENT_METHODS.filter((method) => storedMethods.includes(method));
  const instructions =
    store.paymentInstructions && typeof store.paymentInstructions === 'object'
      ? (store.paymentInstructions as Record<string, unknown>)
      : {};
  return {
    enabledMethods,
    instructions: Object.fromEntries(
      prepaidMethods.map((method) => [
        method,
        typeof instructions[method] === 'string' ? instructions[method] : '',
      ]),
    ) as SellerPaymentSettings['instructions'],
  };
}

export function enabledStorePaymentMethods(store: StorePaymentFields): PaymentMethod[] {
  const settings = storePaymentSettings(store);
  return settings.enabledMethods.filter(
    (method) => method === 'COD' || !!settings.instructions[method].trim(),
  );
}
