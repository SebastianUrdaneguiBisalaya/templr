/** Formats whole numbers with thousands separators (`50,000`), the same in every locale, as in Peru. */
const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

/** Formats a whole number, e.g. `50,000`. */
export function formatNumber(value: number): string {
	return NUMBER_FORMAT.format(value);
}

/** Formats an amount in PEN, e.g. `S/ 1,090`. */
export function formatPen(amount: number): string {
	return `S/ ${formatNumber(amount)}`;
}
