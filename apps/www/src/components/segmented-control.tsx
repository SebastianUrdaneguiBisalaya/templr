'use client';

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/** An option of a {@link SegmentedControl}. */
export interface SegmentedOption<T extends string> {
	readonly label: ReactNode;
	readonly value: T;
}

interface SegmentedControlProps<T extends string> {
	/** The accessible name of the control. */
	readonly label: string;
	readonly onChange: (value: T) => void;
	readonly options: readonly SegmentedOption<T>[];
	readonly value: T;
}

/** Where the pill sits: the offset and width of the selected option. */
interface PillBox {
	readonly left: number;
	readonly width: number;
}

/**
 * A pill-shaped switch between a few options. The ink pill slides to the
 * selected option; the others only change their text color on hover.
 */
export function SegmentedControl<T extends string>({ label, onChange, options, value }: SegmentedControlProps<T>) {
	const buttons = useRef(new Map<T, HTMLButtonElement>());
	const [pill, setPill] = useState<PillBox | null>(null);

	useLayoutEffect(() => {
		const place = () => {
			const button = buttons.current.get(value);
			if (button) setPill({ left: button.offsetLeft, width: button.offsetWidth });
		};
		place();
		// Measured again when a label changes width, e.g. once the font loads.
		const observer = new ResizeObserver(place);
		for (const button of buttons.current.values()) observer.observe(button);
		return () => observer.disconnect();
	}, [value]);

	return (
		<div role='group' aria-label={label} className='relative inline-flex rounded-full bg-white p-[3px] text-[13px] ring-1 ring-inset ring-line-strong'>
			{pill && (
				<span
					aria-hidden='true'
					className='absolute inset-y-[3px] left-0 rounded-full bg-ink transition-[transform,width] duration-[450ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none'
					style={{ transform: `translateX(${pill.left}px)`, width: pill.width }}
				/>
			)}
			{options.map(option => {
				const selected = option.value === value;
				return (
					<button
						key={option.value}
						ref={button => {
							if (button) buttons.current.set(option.value, button);
							else buttons.current.delete(option.value);
						}}
						type='button'
						aria-pressed={selected}
						onClick={() => onChange(option.value)}
						// Until the pill is measured, the selected option paints its own background.
						className={`relative cursor-pointer rounded-full px-3.5 py-1.5 transition-colors duration-300 ${selected ? 'text-white' : 'text-muted hover:text-ink'} ${selected && !pill ? 'bg-ink' : ''}`}
					>
						{option.label}
					</button>
				);
			})}
		</div>
	);
}
