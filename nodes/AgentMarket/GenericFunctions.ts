import type {
  IDataObject,
  IExecuteFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

/** Official AgentMarket production host — not customer-overridable. */
export const OFFICIAL_BASE_URL = 'https://relayrace.info/agentmarket';
export const RAPIDAPI_BASE_URL = 'https://agentmarket1.p.rapidapi.com';
export const RAPIDAPI_HOST = 'agentmarket1.p.rapidapi.com';

export type SkuSpec = {
  id: string;
  path: string;
  method?: IHttpRequestMethods;
  direct_eur?: string;
  label?: string;
  fields?: string[];
};

export function buildIdempotencyKey(
  this: IExecuteFunctions,
  sku: string,
  itemIndex: number,
): string {
  const execId =
    typeof (this as unknown as { getExecutionId?: () => string }).getExecutionId ===
    'function'
      ? (this as unknown as { getExecutionId: () => string }).getExecutionId()
      : 'local';
  // One commercial debit per item index per execution attempt.
  return `n8n:${sku}:${execId}:${itemIndex}`;
}

export function cleanBody(raw: IDataObject): IDataObject {
  const out: IDataObject = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v) && v.length === 0) continue;
    if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v as object).length === 0) {
      continue;
    }
    if (k === 'news_ref') {
      out.news_id = v;
      continue;
    }
    if (k === 'rows_json') {
      if (typeof v === 'string') {
        try {
          out.rows = JSON.parse(v);
        } catch {
          throw new Error('rows_json must be valid JSON');
        }
      } else {
        out.rows = v;
      }
      continue;
    }
    if (k === 'challenge_json') {
      if (typeof v === 'string') {
        try {
          out.challenge = JSON.parse(v);
        } catch {
          throw new Error('challenge_json must be valid JSON');
        }
      } else {
        out.challenge = v;
      }
      continue;
    }
    if (k === 'q' && out.query == null) {
      out.q = v;
      out.query = v;
      continue;
    }
    out[k] = v;
  }
  return out;
}

export async function agentMarketApiRequest(
  this: IExecuteFunctions,
  sku: SkuSpec,
  body: IDataObject,
  itemIndex: number,
): Promise<IDataObject> {
  const creds = await this.getCredentials('agentMarketApi');
  const apiKey = String(creds.apiKey || '').trim();
  const mode = String(creds.authMode || (apiKey.startsWith('am_') ? 'direct' : 'rapidapi')).toLowerCase();
  const useRapid = mode === 'rapidapi' || (!apiKey.startsWith('am_') && mode !== 'direct');

  let options: IHttpRequestOptions;
  if (useRapid) {
    if (!apiKey || apiKey.startsWith('am_')) {
      throw new NodeOperationError(
        this.getNode(),
        'RapidAPI mode requires X-RapidAPI-Key from https://rapidapi.com/FabioBersani/api/agentmarket1',
        { itemIndex },
      );
    }
    options = {
      method: (sku.method || 'POST') as IHttpRequestMethods,
      url: `${RAPIDAPI_BASE_URL}${sku.path}`,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': RAPIDAPI_HOST,
        'X-AgentMarket-Client': 'n8n',
        'Idempotency-Key': buildIdempotencyKey.call(this, sku.id, itemIndex),
        'User-Agent': 'AgentMarket-n8n/1.1.0',
      },
      body,
      json: true,
    };
  } else {
    if (!apiKey.startsWith('am_')) {
      throw new NodeOperationError(
        this.getNode(),
        'Direct mode requires am_ key. Prefer RapidAPI while Direct prepaid (Stripe) is deferred.',
        { itemIndex },
      );
    }
    options = {
      method: (sku.method || 'POST') as IHttpRequestMethods,
      url: `${OFFICIAL_BASE_URL}${sku.path}`,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
        'X-AgentMarket-Channel': 'direct',
        'X-AgentMarket-Client': 'n8n',
        'Idempotency-Key': buildIdempotencyKey.call(this, sku.id, itemIndex),
        'User-Agent': 'AgentMarket-n8n/1.1.0',
      },
      body,
      json: true,
    };
  }

  try {
    const response = await this.helpers.httpRequest(options);
    if (response && typeof response === 'object') {
      return response as IDataObject;
    }
    return { result: response as unknown as string };
  } catch (error) {
    const errObj =
      typeof error === 'object' && error !== null
        ? (error as Record<string, unknown>)
        : { message: String(error) };
    throw new NodeApiError(this.getNode(), errObj as never, { itemIndex });
  }
}
