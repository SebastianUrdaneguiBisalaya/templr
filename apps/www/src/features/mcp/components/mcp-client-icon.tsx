import { ClaudeAI, CodexLight, Gemini } from '@ridemountainpig/svgl-react';
import type { McpClient } from '../types';

/** The names of the AI clients. */
export const MCP_CLIENT_NAMES: Readonly<Record<McpClient, string>> = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };

interface McpClientIconProps {
	readonly className?: string;
	readonly client: McpClient;
}

/** The logo of an AI client, from SVGL. */
export function McpClientIcon({ className, client }: McpClientIconProps) {
	switch (client) {
		case 'claude':
			return <ClaudeAI aria-hidden className={className} />;
		case 'codex':
			return <CodexLight aria-hidden className={className} />;
		case 'gemini':
			return <Gemini aria-hidden className={className} />;
	}
}
