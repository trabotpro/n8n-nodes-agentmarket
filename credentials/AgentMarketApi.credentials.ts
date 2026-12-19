import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

const OFFICIAL_BASE_URL = 'https://relayrace.info/agentmarket';
const RAPIDAPI_BASE_URL = 'https://agentmarket1.p.rapidapi.com';

/**
 * Dual-rail credentials (FCA003):
 * - RapidAPI Hub key (recommended commercial path; Direct prepaid deferred)
 * - AgentMarket Direct am_ key (installed; Stripe financially deferred)
 */
export class AgentMarketApi implements ICredentialType {
  name = 'agentMarketApi';
  displayName = 'AgentMarket API';
  documentationUrl = 'https://rapidapi.com/FabioBersani/api/agentmarket1';
  properties: INodeProperties[] = [
    {
      displayName: 'Auth Mode',
      name: 'authMode',
      type: 'options',
      options: [
        { name: 'RapidAPI Hub (recommended)', value: 'rapidapi' },
        { name: 'AgentMarket Direct am_ (deferred)', value: 'direct' },
      ],
      default: 'rapidapi',
      description:
        'RapidAPI bills the subscriber on Hub. Direct prepaid requires Stripe (currently deferred by Owner).',
    },
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description:
        'RapidAPI: X-RapidAPI-Key from your Hub subscription. Direct: am_ portal key. Never paste Proxy Secret.',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        // Headers are finalized in GenericFunctions based on authMode.
        'X-AgentMarket-Client': 'n8n',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: OFFICIAL_BASE_URL,
      url: '/healthz',
      method: 'GET',
    },
  };
}

export const AGENTMARKET_URLS = {
  OFFICIAL_BASE_URL,
  RAPIDAPI_BASE_URL,
  RAPIDAPI_HOST: 'agentmarket1.p.rapidapi.com',
};
