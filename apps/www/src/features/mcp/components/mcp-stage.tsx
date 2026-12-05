'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLayoutEffect, useRef } from 'react';
import type { McpLabels, McpScenario } from '../types';
import { McpChat } from './mcp-chat';
import { McpEmailPreview } from './mcp-email-preview';

interface McpStageProps {
	readonly labels: McpLabels;
	readonly scenario: McpScenario;
}

/**
 * The chat and the draft of one scenario, which appear step by step once they
 * are in view. Give it a `key` per scenario to play it again. With reduced
 * motion everything is there from the start.
 */
export function McpStage({ labels, scenario }: McpStageProps) {
	const ref = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		const stage = ref.current;
		if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.registerPlugin(ScrollTrigger);
		const context = gsap.context(() => {
			gsap.fromTo(
				'[data-mcp]',
				{ autoAlpha: 0, y: 10 },
				{ autoAlpha: 1, duration: 0.45, ease: 'power2.out', scrollTrigger: { once: true, start: 'top 75%', trigger: stage }, stagger: 0.28, y: 0 }
			);
		}, stage);
		return () => context.revert();
	}, []);

	return (
		<div className='grid gap-5 lg:grid-cols-[1.25fr_1fr]' ref={ref}>
			<McpChat labels={labels} scenario={scenario} />
			<McpEmailPreview email={scenario.email} labels={labels} />
		</div>
	);
}
