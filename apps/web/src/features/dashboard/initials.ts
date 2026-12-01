/**
 * Up to two initials of a name, for avatars: `John Doe` → `JD`, `Acme` → `A`.
 * Empty when the name has no letters to take.
 *
 * @param name - A person's or a workspace's name.
 */
export function initialsOf(name: string): string {
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map(part => part.charAt(0).toUpperCase())
		.join('');
}
