/** A tool of the MCP server called by the assistant, and what came back. */
export interface McpCall {
	readonly result: string;
	/** The name of the tool, as the server registers it. */
	readonly tool: string;
}

/** The AI clients the demo imitates, one per request. */
export type McpClient = 'claude' | 'codex' | 'gemini';

/** One request to the assistant and what it does with it. */
export interface McpScenario {
	readonly ask: string;
	readonly calls: readonly McpCall[];
	/** The client that receives the request, which sets how the chat looks. */
	readonly client: McpClient;
	/** The draft it leaves. */
	readonly email: {
		readonly body: string;
		readonly cta: string;
		readonly heading: string;
		/** The name of the template. */
		readonly name: string;
		/** A variable after the heading, e.g. `{{firstName}}`. */
		readonly variable?: string;
	};
	readonly id: 'welcome' | 'change' | 'photo';
	readonly reply: string;
}

/** The texts of the demo around the scenarios. */
export interface McpLabels {
	readonly client: string;
	/** The placeholder of the message box of each client. */
	readonly composer: Readonly<Record<McpClient, string>>;
	readonly connected: string;
	readonly draft: string;
	readonly footer: string;
	readonly open: string;
	readonly selector: string;
	readonly unsubscribe: string;
}
