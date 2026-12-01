'use client';

import { useTranslation } from '@templr/i18n/react';
import { MAX_TEMPLATE_SEARCH_LENGTH } from '@templr/templates/schemas';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@templr/ui/components/input-group';
import { SearchIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { templatesListPath } from '../paths';

/** How long to wait after typing before searching. */
const SEARCH_DELAY_MS = 300;

interface TemplateSearchProps {
	/** The current search text, from the URL. */
	readonly initialQuery: string;
}

/** Searches the templates by name: updates the `q` search param while typing, back to the first page. */
export function TemplateSearch({ initialQuery }: TemplateSearchProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [query, setQuery] = useState(initialQuery);
	const first = useRef(true);

	useEffect(() => {
		if (first.current) {
			first.current = false;
			return;
		}
		const timer = setTimeout(() => router.replace(templatesListPath({ q: query.trim() })), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [query, router]);

	return (
		<InputGroup className='max-w-xs'>
			<InputGroupAddon>
				<SearchIcon />
			</InputGroupAddon>
			<InputGroupInput
				aria-label={t('templates.search')}
				maxLength={MAX_TEMPLATE_SEARCH_LENGTH}
				onChange={event => setQuery(event.target.value)}
				placeholder={t('templates.search')}
				type='search'
				value={query}
			/>
		</InputGroup>
	);
}
