import { describe, expect, test } from 'bun:test';
import { type BillingPlan, groupPlansByPeriod } from './schemas';

function plan(id: string, tierId: string | null, frequency: number, frequencyType: BillingPlan['frequencyType'] = 'months'): BillingPlan {
	return { amount: 10, currency: 'USD', description: '', frequency, frequencyType, id, name: id, tierId };
}

describe('groupPlansByPeriod', () => {
	test('groups the plans by period in their order', () => {
		const grouped = groupPlansByPeriod([plan('pro-month', 'pro', 1), plan('pro-year', 'pro', 12), plan('agency-month', 'agency', 1), plan('agency-year', 'agency', 12)]);
		expect(grouped.monthly.map(item => item.id)).toEqual(['pro-month', 'agency-month']);
		expect(grouped.annual.map(item => item.id)).toEqual(['pro-year', 'agency-year']);
	});

	test('keeps one plan per tier and period, the first', () => {
		const grouped = groupPlansByPeriod([plan('pro-a', 'pro', 1), plan('pro-b', 'pro', 1), plan('loose-a', null, 1), plan('loose-b', null, 1)]);
		expect(grouped.monthly.map(item => item.id)).toEqual(['pro-a', 'loose-a', 'loose-b']);
	});

	test('leaves out plans of another frequency', () => {
		expect(groupPlansByPeriod([plan('quarter', 'pro', 3)])).toEqual({ annual: [], monthly: [] });
	});
});
