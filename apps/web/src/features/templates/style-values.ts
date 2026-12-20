/**
 * Reads and writes single declarations of a block's inline style. Semicolons
 * inside parentheses or quotes, as in `url(...)`, do not split declarations.
 *
 * @module
 */

/** A declaration: everything up to a semicolon that is outside parentheses and quotes. */
const DECLARATION = /(?:\((?:[^()]|\([^()]*\))*\)|'[^']*'|"[^"]*"|[^;])+/g;

function declarations(style: string): (readonly [string, string])[] {
	return (style.match(DECLARATION) ?? []).flatMap(declaration => {
		const separator = declaration.indexOf(':');
		return separator === -1 ? [] : [[declaration.slice(0, separator).trim(), declaration.slice(separator + 1).trim()] as const];
	});
}

/** The value of a property in an inline style, if set. */
export function readStyleValue(style: string, property: string): string | undefined {
	return declarations(style).find(([name]) => name === property)?.[1];
}

/**
 * An inline style with some properties changed; an `undefined` or empty value
 * removes the property.
 */
export function writeStyleValues(style: string, values: Readonly<Record<string, string | undefined>>): string {
	const next = new Map(declarations(style));
	for (const [property, value] of Object.entries(values)) {
		if (value === undefined || value === '') next.delete(property);
		else next.set(property, value);
	}
	return [...next].map(([property, value]) => `${property}:${value}`).join(';');
}
