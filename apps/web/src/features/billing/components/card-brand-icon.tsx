import { cn } from '@templr/ui/lib/utils';
import { CreditCardIcon } from 'lucide-react';
import { type SimpleIcon, siAmericanexpress, siDinersclub, siDiscover, siJcb, siMastercard, siVisa } from 'simple-icons';

/** The Simple Icons logo of each Mercado Pago payment method id, credit and debit alike. */
const BRAND_ICONS: Readonly<Record<string, SimpleIcon>> = {
	amex: siAmericanexpress,
	debmaster: siMastercard,
	debvisa: siVisa,
	diners: siDinersclub,
	discover: siDiscover,
	jcb: siJcb,
	master: siMastercard,
	visa: siVisa,
};

interface CardBrandIconProps {
	readonly className?: string;
	/** The brand name, read by screen readers. */
	readonly name: string;
	/** Mercado Pago's payment method id, e.g. `visa` or `debmaster`. */
	readonly paymentMethodId: string;
}

/**
 * The logo of a card brand, monochrome in the current text color; a generic
 * card icon for brands Simple Icons has no logo for.
 */
export function CardBrandIcon({ className, name, paymentMethodId }: CardBrandIconProps) {
	const icon = BRAND_ICONS[paymentMethodId];
	if (!icon) return <CreditCardIcon aria-label={name} className={cn('size-4', className)} role='img' />;
	return (
		<svg aria-label={name} className={cn('size-4', className)} fill='currentColor' role='img' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'>
			<path d={icon.path} />
		</svg>
	);
}
