import { describe, expect, test } from 'bun:test';
import { billingConfigFromEnv } from './env';

const mercadoPago = { MERCADOPAGO_ACCESS_TOKEN: 'token', MERCADOPAGO_WEBHOOK_SECRET: 'secret', NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY: 'public' };

describe('billingConfigFromEnv', () => {
	test('billing is disabled without the Mercado Pago variables, even with CRON_SECRET', () => {
		expect(billingConfigFromEnv({ CRON_SECRET: 'a-cron-secret-of-32-characters!!' }).data).toBeNull();
	});

	test('reads CRON_SECRET when it is set', () => {
		expect(billingConfigFromEnv({ ...mercadoPago, CRON_SECRET: ' a-cron-secret-of-32-characters!! ' }).data?.cronSecret).toBe('a-cron-secret-of-32-characters!!');
	});

	test('CRON_SECRET is optional', () => {
		expect(billingConfigFromEnv({ ...mercadoPago, CRON_SECRET: '' }).data?.cronSecret).toBeNull();
	});

	test('rejects a short CRON_SECRET', () => {
		expect(billingConfigFromEnv({ ...mercadoPago, CRON_SECRET: 'short' }).error?.code).toBe('invalid_configuration');
	});
});
