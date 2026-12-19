import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

const OFFICIAL_BASE_URL = 'https://relayrace.info/agentmarket';
const RAPIDAPI_BASE_URL = 'https://agentmarket1.p.rapidapi.com';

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
				'={{$credentials.authMode === "direct" ? "' +
				OFFICIAL_BASE_URL +
				'" : "' +
				RAPIDAPI_BASE_URL +
				'"}}',
			url: '={{$credentials.authMode === "direct" ? "/v1/direct/whoami" : "/healthz"}}',
			method: 'GET',
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'ok',
					value: true,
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
