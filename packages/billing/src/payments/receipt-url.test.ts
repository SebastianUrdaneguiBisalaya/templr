import { describe, expect, test } from 'bun:test';
import { paymentReceiptUrl } from './receipt-url';

const PAYMENT_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

describe('paymentReceiptUrl', () => {
	test('links to the receipt dialog of the subscription page', () => {
		expect(paymentReceiptUrl('https://app.example.com', PAYMENT_ID)).toBe(`https://app.example.com/subscription?receipt=${PAYMENT_ID}`);
	});

	test('ignores a trailing slash and a path in the base URL', () => {
		expect(paymentReceiptUrl('http://localhost:3000/', PAYMENT_ID)).toBe(`http://localhost:3000/subscription?receipt=${PAYMENT_ID}`);
		expect(paymentReceiptUrl('https://app.example.com/es/templates', PAYMENT_ID)).toBe(`https://app.example.com/subscription?receipt=${PAYMENT_ID}`);
	});
});
