/**
 * Keeps user text from being read as a spreadsheet formula.
 *
 * @module
 */

/** The characters a spreadsheet reads as the start of a formula. */
const FORMULA_START = /^[=+\-@\t\r\n]/;

/**
 * Prefixes a value that starts like a formula with an apostrophe, so it stays
 * text also when the sheet is exported to CSV and opened elsewhere.
 *
 * @param value - The text of a cell.
 */
export function neutralizeFormula(value: string): string {
	return FORMULA_START.test(value) ? `'${value}` : value;
}
