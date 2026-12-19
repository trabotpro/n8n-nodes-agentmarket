import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	INode,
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
	live_usdc?: string;
	label?: string;
	fields?: string[];
};

export function buildIdempotencyKey(
	this: IExecuteFunctions,
	sku: string,
	itemIndex: number,
): string {
	const execId =
		typeof (this as unknown as { getExecutionId?: () => string }).getExecutionId === 'function'
			? (this as unknown as { getExecutionId: () => string }).getExecutionId()
			: 'local';
	// One commercial debit per item index per execution attempt.
	return `n8n:${sku}:${execId}:${itemIndex}`;
}

function asComparable(value: unknown): string {
	return String(value);
}

function assignAlias(
	out: IDataObject,
	node: INode,
	itemIndex: number,
	primary: string,
	alias: string,
	value: unknown,
	sourceKey: string,
): void {
	const existing = out[primary] ?? out[alias];
	if (existing !== undefined && asComparable(existing) !== asComparable(value)) {
		throw new NodeOperationError(
			node,
			`${primary} and ${alias} must match when both are sent`,
			{ itemIndex },
		);
	}
	out[primary] = value as IDataObject[string];
	out[alias] = value as IDataObject[string];
	if (sourceKey !== primary && sourceKey !== alias) {
		out[sourceKey] = value as IDataObject[string];
	}
}

export function cleanBody(raw: IDataObject, node: INode, itemIndex = 0): IDataObject {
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
					throw new NodeOperationError(node, 'rows_json must be valid JSON', { itemIndex });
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
					throw new NodeOperationError(node, 'challenge_json must be valid JSON', { itemIndex });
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
		if (k === 'since' || k === 'since_ts') {
			assignAlias(out, node, itemIndex, 'since', 'since_ts', v, k);
			continue;
		}
		if (k === 'document_b64' || k === 'content_b64') {
			assignAlias(out, node, itemIndex, 'document_b64', 'content_b64', v, k);
			continue;
		}
		if (k === 'asset_symbol' || k === 'token_symbol' || k === 'token') {
			out.token = v;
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

	if (useRapid) {
		if (!apiKey || apiKey.startsWith('am_')) {
			throw new NodeOperationError(
				this.getNode(),
				'RapidAPI mode requires X-RapidAPI-Key from https://rapidapi.com/FabioBersani/api/agentmarket1',
				{ itemIndex },
			);
		}
	} else if (!apiKey.startsWith('am_')) {
		throw new NodeOperationError(
			this.getNode(),
			'Direct mode requires an am_ key. Direct prepaid is not publicly available. Use RapidAPI.',
			{ itemIndex },
		);
	}

	const options: IHttpRequestOptions = {
		method: (sku.method || 'POST') as IHttpRequestMethods,
		url: `${useRapid ? RAPIDAPI_BASE_URL : OFFICIAL_BASE_URL}${sku.path}`,
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			'X-AgentMarket-Client': 'n8n',
			'Idempotency-Key': buildIdempotencyKey.call(this, sku.id, itemIndex),
			'User-Agent': 'AgentMarket-n8n/1.2.0',
		},
		body,
		json: true,
	};

	try {
		const response = await this.helpers.httpRequestWithAuthentication.call(
			this,
			'agentMarketApi',
			options,
		);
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
