'use client';

import type { ActionResult, PreviewValues } from '@templr/api';
import { useTranslation } from '@templr/i18n/react';
import type { RenderedTemplate } from '@templr/templates';
import { htmlForColorMode, INVERTED_FRAME_FILTER, PREVIEW_COLOR_MODES, type PreviewColorMode, type TemplateVariable } from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@templr/ui/components/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@templr/ui/components/popover';
import { Separator } from '@templr/ui/components/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@templr/ui/components/sheet';
import { Spinner } from '@templr/ui/components/spinner';
import { ToggleGroup, ToggleGroupItem } from '@templr/ui/components/toggle-group';
import { BracesIcon, ContrastIcon, DownloadIcon, EyeIcon, InfoIcon, MonitorIcon, MoonIcon, RotateCcwIcon, SearchIcon, SmartphoneIcon, SunIcon, TabletIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';

/** How long to wait after the last keystroke in a variable before rendering again. */
const RENDER_DELAY_MS = 400;

/** The screen widths the preview can show the email at, in CSS pixels; desktop takes the whole panel. */
const DEVICE_WIDTHS = { desktop: null, mobile: 375, tablet: 768 } as const;

const DEVICES = [
	{ icon: MonitorIcon, value: 'desktop' },
	{ icon: TabletIcon, value: 'tablet' },
	{ icon: SmartphoneIcon, value: 'mobile' },
] as const;

const deviceSchema = z.enum(['desktop', 'tablet', 'mobile']);

type Device = z.infer<typeof deviceSchema>;

const COLOR_MODE_ICONS = { dark: MoonIcon, inverted: ContrastIcon, light: SunIcon } as const;

const colorModeSchema = z.enum(PREVIEW_COLOR_MODES);

/** Characters that file names cannot contain on common systems. */
const UNSAFE_FILE_NAME = /[\\/:*?"<>|]+/g;

/** From how many variables the popover offers a search. */
const SEARCH_FROM = 8;

interface VariablesPopoverProps {
	readonly onChange: (values: Readonly<Record<string, string>>) => void;
	readonly values: Readonly<Record<string, string>>;
	readonly variables: readonly TemplateVariable[];
}

/**
 * "Variables" button and its popover: an input per variable of the template,
 * in a scrolling list (with a search when there are many). The preview behind
 * it renders again as the values change, so the email stays in sight.
 */
function VariablesPopover({ onChange, values, variables }: VariablesPopoverProps) {
	const { t } = useTranslation();
	const [query, setQuery] = useState('');
	const filled = Object.values(values).filter(value => value !== '').length;
	const shown = variables.filter(variable => variable.key.toLowerCase().includes(query.trim().toLowerCase()));

	return (
		<Popover>
			<PopoverTrigger render={<Button size='sm' variant='outline' />}>
				<BracesIcon />
				{t('templates.preview.variables.open', { count: variables.length })}
			</PopoverTrigger>
			<PopoverContent align='end' className='w-96 gap-3'>
				<div className='flex items-center justify-between gap-2'>
					<div className='flex flex-col'>
						<h3 className='font-medium'>{t('templates.preview.variables.title')}</h3>
						<p className='text-xs text-muted-foreground'>{t('templates.preview.variables.filled', { filled, total: variables.length })}</p>
					</div>
					<Button disabled={filled === 0} onClick={() => onChange({})} size='xs' variant='ghost'>
						<RotateCcwIcon />
						{t('templates.preview.variables.reset')}
					</Button>
				</div>
				{variables.length >= SEARCH_FROM && (
					<InputGroup>
						<InputGroupAddon>
							<SearchIcon />
						</InputGroupAddon>
						<InputGroupInput
							aria-label={t('templates.preview.variables.search')}
							onChange={event => setQuery(event.target.value)}
							placeholder={t('templates.preview.variables.search')}
							value={query}
						/>
					</InputGroup>
				)}
				<FieldGroup className='max-h-80 gap-4 overflow-auto pr-1'>
					{shown.length === 0 && <p className='py-4 text-center text-xs text-muted-foreground'>{t('templates.preview.variables.noMatches')}</p>}
					{shown.map(variable => (
						<Field key={variable.key}>
							<FieldLabel htmlFor={`preview-${variable.key}`}>{variable.key}</FieldLabel>
							<Input
								id={`preview-${variable.key}`}
								onChange={event => onChange({ ...values, [variable.key]: event.target.value })}
								placeholder={variable.fallback ?? undefined}
								value={values[variable.key] ?? ''}
							/>
							{variable.fallback === null && <FieldDescription>{t('templates.preview.noFallback')}</FieldDescription>}
						</Field>
					))}
				</FieldGroup>
			</PopoverContent>
		</Popover>
	);
}

interface TemplatePreviewProps {
	/** The download name, without the `.html` extension. */
	readonly fileName: string;
	/** Resolves to the variables to ask for, or `null` when the preview cannot open (e.g. the draft could not be saved). */
	readonly loadVariables: () => Promise<readonly TemplateVariable[] | null>;
	/** Renders the template on the server with the given values. */
	readonly render: (values: PreviewValues) => Promise<ActionResult<RenderedTemplate>>;
}

type PreviewState = { readonly status: 'error' } | { readonly status: 'loading' } | { readonly html: string; readonly status: 'ready' };

/**
 * "Preview" button and its side panel: the template rendered on the server, as
 * email clients get it, with an input per variable, at a desktop, tablet or
 * mobile width, in light mode or in an approximation of dark mode (the
 * email's dark styles, or inverted colors). The preview renders again as
 * values change, and the rendered HTML can be downloaded as it is.
 */
export function TemplatePreview({ fileName, loadVariables, render }: TemplatePreviewProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [opening, setOpening] = useState(false);
	const [variables, setVariables] = useState<readonly TemplateVariable[]>([]);
	const [values, setValues] = useState<Readonly<Record<string, string>>>({});
	const [preview, setPreview] = useState<PreviewState>({ status: 'loading' });
	const [device, setDevice] = useState<Device>('desktop');
	const [colorMode, setColorMode] = useState<PreviewColorMode>('light');
	// Only the latest render may update the preview.
	const request = useRef(0);

	async function openPreview() {
		setOpening(true);
		const loaded = await loadVariables();
		setOpening(false);
		if (loaded === null) return;
		setVariables(loaded);
		setValues({});
		setPreview({ status: 'loading' });
		setOpen(true);
	}

	useEffect(() => {
		if (!open) return;
		const id = ++request.current;
		// Empty inputs fall back to the variable's fallback, like a missing value in the API.
		const filled = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''));
		const timer = setTimeout(
			async () => {
				const rendered = await render(filled);
				if (id !== request.current) return;
				setPreview(rendered.ok ? { html: rendered.data.html, status: 'ready' } : { status: 'error' });
			},
			Object.keys(values).length === 0 ? 0 : RENDER_DELAY_MS
		);
		return () => clearTimeout(timer);
	}, [open, render, values]);

	function changeDevice(value: readonly string[]) {
		// A toggle group allows no selection; keep the current device then.
		const parsed = deviceSchema.safeParse(value[0]);
		if (parsed.success) setDevice(parsed.data);
	}

	function changeColorMode(value: readonly string[]) {
		const parsed = colorModeSchema.safeParse(value[0]);
		if (parsed.success) setColorMode(parsed.data);
	}

	const width = DEVICE_WIDTHS[device];

	function download() {
		if (preview.status !== 'ready') return;
		const url = URL.createObjectURL(new Blob([preview.html], { type: 'text/html;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `${fileName.replace(UNSAFE_FILE_NAME, '-').trim() || 'template'}.html`;
		link.click();
		URL.revokeObjectURL(url);
	}

	return (
		<>
			<Button disabled={opening} onClick={() => void openPreview()} size='sm' variant='ghost'>
				{opening ? <Spinner /> : <EyeIcon />}
				{t('templates.preview.open')}
			</Button>
			<Sheet onOpenChange={setOpen} open={open}>
				<SheetContent className='w-full data-[side=right]:sm:max-w-5xl'>
					<SheetHeader>
						<SheetTitle>{t('templates.preview.title')}</SheetTitle>
						<SheetDescription>{variables.length === 0 ? t('templates.preview.noVariables') : t('templates.preview.description')}</SheetDescription>
					</SheetHeader>
					<div className='flex flex-wrap items-center justify-between gap-2 px-4'>
						<div className='flex flex-wrap items-center gap-2'>
							{/* No spacing: the items join into one group, like a button group. */}
							<ToggleGroup aria-label={t('templates.preview.device')} onValueChange={changeDevice} size='sm' spacing={0} value={[device]} variant='outline'>
								{DEVICES.map(({ icon: Icon, value }) => (
									<ToggleGroupItem aria-label={t(`templates.preview.devices.${value}`)} key={value} value={value}>
										<Icon />
										{t(`templates.preview.devices.${value}`)}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
							<Separator className='h-5 data-vertical:self-center' orientation='vertical' />
							<ToggleGroup aria-label={t('templates.preview.colorMode')} onValueChange={changeColorMode} size='sm' spacing={0} value={[colorMode]} variant='outline'>
								{PREVIEW_COLOR_MODES.map(value => {
									const Icon = COLOR_MODE_ICONS[value];
									return (
										<ToggleGroupItem aria-label={t(`templates.preview.colorModes.${value}`)} key={value} value={value}>
											<Icon />
											{t(`templates.preview.colorModes.${value}`)}
										</ToggleGroupItem>
									);
								})}
							</ToggleGroup>
						</div>
						<div className='flex items-center gap-2'>
							{variables.length > 0 && <VariablesPopover onChange={setValues} values={values} variables={variables} />}
							<Button disabled={preview.status !== 'ready'} onClick={download} size='sm'>
								<DownloadIcon />
								{t('templates.preview.download')}
							</Button>
						</div>
					</div>
					{colorMode !== 'light' && (
						<p className='flex items-start gap-1.5 px-4 text-xs text-muted-foreground'>
							<InfoIcon aria-hidden className='mt-0.5 size-3.5 shrink-0' />
							{t(`templates.preview.colorModeNotes.${colorMode}`)}
						</p>
					)}
					<div className='relative flex min-h-0 flex-1 justify-center overflow-x-auto px-4 pb-4'>
						{preview.status === 'error' ? (
							<p className='text-sm text-destructive'>{t('templates.preview.failed')}</p>
						) : preview.status === 'loading' ? (
							<div className='flex h-full items-center justify-center'>
								<Spinner />
							</div>
						) : (
							// No scripts run in the preview: the sandbox has no permissions.
							<iframe
								className='h-full max-w-none shrink-0 border bg-white transition-[width] duration-200'
								sandbox=''
								srcDoc={htmlForColorMode(preview.html, colorMode)}
								style={{ filter: colorMode === 'inverted' ? INVERTED_FRAME_FILTER : undefined, width: width === null ? '100%' : `${width}px` }}
								title={t('templates.preview.title')}
							/>
						)}
					</div>
				</SheetContent>
			</Sheet>
		</>
	);
}
