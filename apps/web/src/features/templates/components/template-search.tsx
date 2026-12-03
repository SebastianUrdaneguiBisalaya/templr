'use client';

import { useTranslation } from '@templr/i18n/react';
import { MAX_TEMPLATE_SEARCH_LENGTH } from '@templr/templates/schemas';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@templr/ui/components/input-group';
import { SearchIcon } from 'lucide-react';
import { debounce, useQueryStates } from 'nuqs';
import { templatesSearchParams } from '../search-params';

/** How long to wait after typing before searching. */
const SEARCH_DELAY_MS = 300;

/**
 * Searches the templates by name. The text lives in the URL (`q`, through
 * `nuqs`), updated shortly after typing; a new search goes back to the first
 * page and renders the list again on the server.
 */
export function TemplateSearch() {
	const { t } = useTranslation();
	const [{ q }, setParams] = useQueryStates({ cursor: templatesSearchParams.cursor, q: templatesSearchParams.q }, { shallow: false });

	return (
		<InputGroup className='max-w-xs'>
			<InputGroupAddon>
				<SearchIcon />
			</InputGroupAddon>
			<InputGroupInput
				aria-label={t('templates.search')}
				maxLength={MAX_TEMPLATE_SEARCH_LENGTH}
				onChange={event => void setParams({ cursor: null, q: event.target.value }, { limitUrlUpdates: debounce(SEARCH_DELAY_MS) })}
				placeholder={t('templates.search')}
				type='search'
				value={q}
			/>
		</InputGroup>
	);
}
