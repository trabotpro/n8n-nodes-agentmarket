import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

const OFFICIAL_BASE_URL = 'https://relayrace.info/agentmarket';
const RAPIDAPI_BASE_URL = 'https://agentmarket1.p.rapidapi.com';
/** Loopback TEST only. Ports 1024-65535. Direct mode only. */
const LOOPBACK_TEST_EXPR =
	'/^http:\\/\\/(127\\.0\\.0\\.1|localhost):(102[4-9]|10[3-9][0-9]|1[1-9][0-9]{2}|[2-9][0-9]{3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])$/.test($credentials.testBaseUrl || "")';

/**
 * Dual-rail credentials:
 * - RapidAPI Hub key (recommended commercial path)
 * - AgentMarket Direct am_ key (not publicly available)
 */
export class AgentMarketApi implements ICredentialType {
	name = 'agentMarketApi';
	displayName = 'AgentMarket API';
	documentationUrl = 'https://rapidapi.com/FabioBersani/api/agentmarket1';
	icon: Icon = {
		light: 'file:agentmarket.temporary.svg',
		dark: 'file:agentmarket.temporary.dark.svg',
	};
	properties: INodeProperties[] = [
		{
			displayName: 'Auth Mode',
			name: 'authMode',
			type: 'options',
			options: [
				{ name: 'RapidAPI Hub (Recommended)', value: 'rapidapi' },
				{ name: 'AgentMarket Direct am_ (Not Public)', value: 'direct' },
			],
			default: 'rapidapi',
			description:
				'RapidAPI bills the subscriber on Hub. Direct prepaid is not publicly available.',
		},
		{
			displayName: 'Local TEST Base URL',
			name: 'testBaseUrl',
			type: 'string',
			default: '',
			required: false,
			description:
				'Leave empty for the official host. Direct mode only: http://127.0.0.1:<port> or http://localhost:<port>, port 1024-65535. Any other host is rejected. RapidAPI mode never sends the Hub key to this URL.',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'RapidAPI: X-RapidAPI-Key from your Hub subscription. Direct: am_ portal key. Never paste a proxy secret.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-AgentMarket-Client': 'n8n',
				'X-RapidAPI-Key':
					'={{$credentials.authMode === "direct" ? "" : $credentials.apiKey}}',
				'X-RapidAPI-Host':
					'={{$credentials.authMode === "direct" ? "" : "agentmarket1.p.rapidapi.com"}}',
				'X-API-Key': '={{$credentials.authMode === "direct" ? $credentials.apiKey : ""}}',
				'X-AgentMarket-Channel': '={{$credentials.authMode === "direct" ? "direct" : ""}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL:
				'={{$credentials.authMode === "direct" && ' +
				LOOPBACK_TEST_EXPR +
				' ? $credentials.testBaseUrl : ($credentials.authMode === "direct" ? "' +
				OFFICIAL_BASE_URL +
				'" : "' +
				RAPIDAPI_BASE_URL +
				'")}}',
			url:
				'={{$credentials.authMode === "direct" && ' +
				LOOPBACK_TEST_EXPR +
				' ? "/health" : ($credentials.authMode === "direct" ? "/v1/direct/whoami" : "/healthz")}}',
			method: 'GET',
			disableFollowRedirect: true,
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'ok',
					value: false,
					message: 'Credential rejected or free health check did not return ok',
				},
			},
		],
	};
}

export const AGENTMARKET_URLS = {
	OFFICIAL_BASE_URL,
	RAPIDAPI_BASE_URL,
	RAPIDAPI_HOST: 'agentmarket1.p.rapidapi.com',
};
