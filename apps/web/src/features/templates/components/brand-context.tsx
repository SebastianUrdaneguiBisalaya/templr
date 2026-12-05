'use client';

import type { TemplateBrand } from '@templr/render/brand';
import { createContext, use } from 'react';

/** A brand kit the template can follow, with the brand it renders with. */
export interface BrandKitOption {
	readonly brand: TemplateBrand;
	readonly id: string;
	readonly isDefault: boolean;
	readonly name: string;
}

/** The brand kit of the template being edited. */
export interface TemplateBrandState {
	/** The brand the template renders with: that of its brand kit, else of the workspace default. */
	readonly brand: TemplateBrand;
	/** The brand kit linked to the template; `null` for the workspace default. */
	readonly brandKitId: string | null;
	/** Every brand kit of the workspace, the default first. */
	readonly brandKits: readonly BrandKitOption[];
	/** Links another brand kit to the template, or `null` for the workspace default; absent when the template cannot be edited. */
	readonly onBrandKitChange?: (brandKitId: string | null) => void;
}

/** A brand with no tokens, for editors outside a template (e.g. components). */
const NO_BRAND: TemplateBrandState = { brand: { socialLinks: [], tokens: {}, variables: {} }, brandKitId: null, brandKits: [] };

/** The brand kit of the template being edited, for the canvas and the Properties tab. */
export const TemplateBrandContext = createContext<TemplateBrandState>(NO_BRAND);

/** The brand kit of the template being edited ({@link TemplateBrandContext}). */
export function useTemplateBrand(): TemplateBrandState {
	return use(TemplateBrandContext);
}
