import Link from 'next/link';

interface NavbarItemProps {
	readonly href: string;
	readonly label: string;
}

/**
 * A text link of the navbar. On hover it gets a warm gray pill and its text
 * turns darker and a bit bolder. The label is laid out twice, the hidden copy
 * already bold, so the item keeps its width and its neighbors do not move.
 */
export function NavbarItem({ href, label }: NavbarItemProps) {
	return (
		<Link
			href={href}
			data-label={label}
			className='inline-flex h-8 flex-col items-center justify-center rounded-full px-3 text-sm text-ink-soft transition-[color,background-color,font-weight] duration-200 after:invisible after:h-0 after:overflow-hidden after:font-medium after:content-[attr(data-label)] hover:bg-wash hover:font-medium hover:text-ink'
		>
			{label}
		</Link>
	);
}
