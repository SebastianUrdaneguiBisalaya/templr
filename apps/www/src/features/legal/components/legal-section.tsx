import type { LegalBlock, LegalSection as LegalSectionData } from '@templr/i18n';
import { RichText } from './rich-text';

interface LegalSectionProps {
	/** The position of the section in the document, from 1. */
	readonly number: number;
	readonly section: LegalSectionData;
}

/** A block of a section: a paragraph, a list or a highlighted note. */
function Block({ block }: { readonly block: LegalBlock }) {
	if (block.type === 'list') {
		return (
			<ul className='grid gap-2.5'>
				{block.items.map(item => (
					<li className='flex gap-3 text-[15.5px] leading-7 text-ink-soft' key={item}>
						<span aria-hidden className='mt-[11px] size-1.5 shrink-0 rounded-full bg-ink/30' />
						<span>
							<RichText text={item} />
						</span>
					</li>
				))}
			</ul>
		);
	}
	if (block.type === 'note') {
		return (
			<p className='rounded-2xl bg-butter/50 px-5 py-4 text-[15px] leading-7 font-medium text-ink ring-1 ring-ink/5'>
				<RichText text={block.text} />
			</p>
		);
	}
	return (
		<p className='text-[15.5px] leading-7 text-ink-soft'>
			<RichText text={block.text} />
		</p>
	);
}

/** A numbered section of a legal document, anchored by its id. */
export function LegalSection({ number, section }: LegalSectionProps) {
	return (
		<section className='scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0' id={section.id}>
			<h2 className='mb-5 flex items-baseline gap-3 text-[26px] leading-tight font-medium tracking-[-0.02em]'>
				<span className='font-mono text-xs font-normal text-muted'>{String(number).padStart(2, '0')}</span>
				{section.title}
			</h2>
			<div className='grid gap-4'>
				{section.blocks.map(block => (
					<Block block={block} key={block.type === 'list' ? block.items.join('|') : block.text} />
				))}
			</div>
		</section>
	);
}
