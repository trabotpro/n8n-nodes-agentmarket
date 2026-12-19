import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { agentMarketApiRequest, cleanBody, type SkuSpec } from './GenericFunctions';

type SkuDef = SkuSpec & { fields: string[] };

const SKUS: Record<string, SkuDef> = {
	A04: { id: 'A04', path: "/v1/data/validate", method: 'POST', direct_eur: "0.005", label: "Validate Structured Data", fields: ["rows_json", "csv_text", "format"] as string[] },
	B01: { id: 'B01', path: "/v1/b2b/catalog_audit", method: 'POST', direct_eur: "0.020", label: "Audit E-Commerce Catalog", fields: ["csv_text", "format"] as string[] },
	B02: { id: 'B02', path: "/v1/b2b/site_monitor", method: 'POST', direct_eur: "0.006", label: "Check Website Health (One-Shot)", fields: ["url"] as string[] },
	D01: { id: 'D01', path: "/v1/documents/extract", method: 'POST', direct_eur: "0.030", label: "Extract Document Text and Tables", fields: ["text", "document_b64", "filename", "format"] as string[] },
	NL01: { id: 'NL01', path: "/v1/news/latest", method: 'POST', direct_eur: "0.006", label: "Find Latest News", fields: ["limit"] as string[] },
	NS01: { id: 'NS01', path: "/v1/news/search", method: 'POST', direct_eur: "0.006", label: "Find News by Search Query", fields: ["q", "limit", "topic", "source"] as string[] },
	NT01: { id: 'NT01', path: "/v1/news/by_topic", method: 'POST', direct_eur: "0.006", label: "Find News by Topic", fields: ["topic", "limit"] as string[] },
	NR01: { id: 'NR01', path: "/v1/news/by_source", method: 'POST', direct_eur: "0.006", label: "Find News by Source", fields: ["source", "limit"] as string[] },
	NM01: { id: 'NM01', path: "/v1/news/summary", method: 'POST', direct_eur: "0.008", label: "Summarize News Item", fields: ["title", "text", "news_ref"] as string[] },
	NV01: { id: 'NV01', path: "/v1/news/verify", method: 'POST', direct_eur: "0.006", label: "Verify News Claim", fields: ["claim", "text", "news_ref"] as string[] },
	NC01: { id: 'NC01', path: "/v1/news/changes", method: 'POST', direct_eur: "0.006", label: "Find News Changes Since Timestamp", fields: ["since_ts", "limit"] as string[] },
	C01: { id: 'C01', path: "/v1/crypto/price", method: 'POST', direct_eur: "0.003", label: "Get On-Chain Indicative Price", fields: ["pair", "symbol"] as string[] },
	C02: { id: 'C02', path: "/v1/crypto/balance", method: 'POST', direct_eur: "0.004", label: "Get Public Address Balance", fields: ["address", "token", "chain"] as string[] },
	C03: { id: 'C03', path: "/v1/crypto/tx", method: 'POST', direct_eur: "0.008", label: "Verify On-Chain Transaction", fields: ["tx_hash", "chain"] as string[] },
	C04: { id: 'C04', path: "/v1/crypto/gas", method: 'POST', direct_eur: "0.003", label: "Get Network Gas Snapshot", fields: ["chain"] as string[] },
	C05: { id: 'C05', path: "/v1/crypto/address_validate", method: 'POST', direct_eur: "0.003", label: "Validate Blockchain Address", fields: ["address", "chain"] as string[] },
	C06: { id: 'C06', path: "/v1/crypto/network", method: 'POST', direct_eur: "0.003", label: "Get Blockchain Network Intelligence", fields: ["network"] as string[] },
	C07: { id: 'C07', path: "/v1/payments/quote_intel", method: 'POST', direct_eur: "0.005", label: "Get Payment Quote Intelligence", fields: ["amount", "asset", "network", "payTo"] as string[] },
	C08: { id: 'C08', path: "/v1/crypto/hash", method: 'POST', direct_eur: "0.003", label: "Compute Content Integrity Digest", fields: ["text"] as string[] },
	P01: { id: 'P01', path: "/v1/payments/x402_inspect", method: 'POST', direct_eur: "0.008", label: "Inspect X402 Challenge", fields: ["challenge_json"] as string[] },
	P02: { id: 'P02', path: "/v1/payments/usdc_transfer_verify", method: 'POST', direct_eur: "0.012", label: "Verify USDC Transfer (Base)", fields: ["tx_hash", "pay_to"] as string[] },
	W01: { id: 'W01', path: "/v1/weather/current", method: 'POST', direct_eur: "0.003", label: "Get US Weather Current (NWS)", fields: ["lat", "lon"] as string[] },
	W02: { id: 'W02', path: "/v1/weather/forecast", method: 'POST', direct_eur: "0.004", label: "Get US Weather Forecast (NWS)", fields: ["lat", "lon"] as string[] },
	G01: { id: 'G01', path: "/v1/geo/distance", method: 'POST', direct_eur: "0.003", label: "Calculate Great-Circle Distance", fields: ["lat1", "lon1", "lat2", "lon2"] as string[] },
};

/**
 * AgentMarket commercial Community Node.
 * Auth: RapidAPI Hub key recommended. Direct am_ remains deferred. Host fixed to official production URL.
 * Billing: one Direct debit per input item per execution (Idempotency-Key).
 * No dynamic dropdowns that call paid AgentMarket endpoints.
 */
export class AgentMarket implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'AgentMarket',
		name: 'agentMarket',
		icon: 'file:agentmarket.temporary.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter["operation"] + " · " + $parameter["resource"] }}',
		description:
			'Call AgentMarket commercial APIs. Recommended auth is a RapidAPI Hub key. Direct prepaid remains deferred.',
		defaults: { name: 'AgentMarket' },
		inputs: ['main'],
		outputs: ['main'],
		credentials: [{ name: 'agentMarketApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: "Data", value: "data" },
				{ name: "Commerce", value: "commerce" },
				{ name: "Documents", value: "documents" },
				{ name: "News", value: "news" },
				{ name: "Crypto", value: "crypto" },
				{ name: "Payments", value: "payments" },
				{ name: "Weather", value: "weather" },
				{ name: "Geo", value: "geo" }
				],
				default: 'data',
			},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['data'] } },
			options: [
				{
					name: "Validate Structured Data",
					value: 'A04',
					description: "Check rows of CSV or JSON for missing values, type issues, and basic data-quality problems. Returns a clear report you can use in later Zap steps. Direct prepaid ~\u20ac0.005/success.",
					action: "Validate Structured Data",
				}
			],
			default: 'A04',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['commerce'] } },
			options: [
				{
					name: "Audit E-Commerce Catalog",
					value: 'B01',
					description: "Review a product catalog for missing titles, bad prices, broken image hints, and other listing hygiene issues. Useful after Shopify or Sheets exports. Direct prepaid ~\u20ac0.020/success.",
					action: "Audit E-Commerce Catalog",
				},				{
					name: "Check Website Health (One-Shot)",
					value: 'B02',
					description: "Run a single availability/TLS/timing check against a public HTTPS URL. Good for scheduled uptime-style alerts without continuous polling inside AgentMarket. Direct prepaid ~\u20ac0.006/success.",
					action: "Check Website Health (One-Shot)",
				}
			],
			default: 'B01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['documents'] } },
			options: [
				{
					name: "Extract Document Text and Tables",
					value: 'D01',
					description: "Extract text and simple tables from pasted document content (or base64). Designed for Drive/email text hand-off \u2014 keep payloads under Gateway size limits. Direct prepaid ~\u20ac0.030/success.",
					action: "Extract Document Text and Tables",
				}
			],
			default: 'D01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['news'] } },
			options: [
				{
					name: "Find Latest News",
					value: 'NL01',
					description: "Fetch the newest items from the AgentMarket news archive with provenance metadata. Direct prepaid ~\u20ac0.006/success.",
					action: "Find Latest News",
				},				{
					name: "Find News by Search Query",
					value: 'NS01',
					description: "Search the AgentMarket news archive by keyword. Returns matching items for downstream filtering. Direct prepaid ~\u20ac0.006/success.",
					action: "Find News by Search Query",
				},				{
					name: "Find News by Topic",
					value: 'NT01',
					description: "List archive items for a topic slug such as blockchain_crypto. Direct prepaid ~\u20ac0.006/success.",
					action: "Find News by Topic",
				},				{
					name: "Find News by Source",
					value: 'NR01',
					description: "List archive items from a named source (for example SEC). Direct prepaid ~\u20ac0.006/success.",
					action: "Find News by Source",
				},				{
					name: "Summarize News Item",
					value: 'NM01',
					description: "Produce a heuristic summary that separates facts_from_source from inferences. Not a legal or investment opinion. Direct prepaid ~\u20ac0.008/success.",
					action: "Summarize News Item",
				},				{
					name: "Verify News Claim",
					value: 'NV01',
					description: "Heuristically check a claim against provided text or archive context. Never upgrades HEURISTIC to CERTAIN. Direct prepaid ~\u20ac0.006/success.",
					action: "Verify News Claim",
				},				{
					name: "Find News Changes Since Timestamp",
					value: 'NC01',
					description: "Return archive deltas since a Unix timestamp. Does not invent changes. Direct prepaid ~\u20ac0.006/success.",
					action: "Find News Changes Since Timestamp",
				}
			],
			default: 'NL01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['crypto'] } },
			options: [
				{
					name: "Get On-Chain Indicative Price",
					value: 'C01',
					description: "Fetch an indicative spot price for a pair such as ETH-USD. Not trading advice. Direct prepaid ~\u20ac0.003/success.",
					action: "Get On-Chain Indicative Price",
				},				{
					name: "Get Public Address Balance",
					value: 'C02',
					description: "Read a public chain balance for an address (native or token). Read-only; no transfers. Direct prepaid ~\u20ac0.004/success.",
					action: "Get Public Address Balance",
				},				{
					name: "Verify On-Chain Transaction",
					value: 'C03',
					description: "Look up a transaction hash and report receipt/status. Verification only \u2014 does not send funds. Direct prepaid ~\u20ac0.008/success.",
					action: "Verify On-Chain Transaction",
				},				{
					name: "Get Network Gas Snapshot",
					value: 'C04',
					description: "Return a current gas/base-fee style snapshot for a supported chain. Indicative only. Direct prepaid ~\u20ac0.003/success.",
					action: "Get Network Gas Snapshot",
				},				{
					name: "Validate Blockchain Address",
					value: 'C05',
					description: "Validate address format/checksum for a supported chain. Does not prove ownership or send funds. Direct prepaid ~\u20ac0.003/success.",
					action: "Validate Blockchain Address",
				},				{
					name: "Get Blockchain Network Intelligence",
					value: 'C06',
					description: "Return indicative network metadata for a supported chain identifier. Not trading advice. Direct prepaid ~\u20ac0.003/success.",
					action: "Get Blockchain Network Intelligence",
				},				{
					name: "Get Payment Quote Intelligence",
					value: 'C07',
					description: "Inspect indicative payment-quote fields for an amount/asset/network/payTo tuple. Does not execute payment. Direct prepaid ~\u20ac0.005/success.",
					action: "Get Payment Quote Intelligence",
				},				{
					name: "Compute Content Integrity Digest",
					value: 'C08',
					description: "Compute a content integrity digest for supplied text. Not a timestamping or legal evidence service. Direct prepaid ~\u20ac0.003/success.",
					action: "Compute Content Integrity Digest",
				}
			],
			default: 'C01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['payments'] } },
			options: [
				{
					name: "Inspect X402 Challenge",
					value: 'P01',
					description: "Structurally inspect an x402 payment challenge JSON. Does not pay or settle. Direct prepaid ~\u20ac0.008/success.",
					action: "Inspect X402 Challenge",
				},				{
					name: "Verify USDC Transfer (Base)",
					value: 'P02',
					description: "Verify whether a Base USDC transfer matches an expected pay-to address. Read-only verification \u2014 does not move funds. Direct prepaid ~\u20ac0.012/success.",
					action: "Verify USDC Transfer (Base)",
				}
			],
			default: 'P01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['weather'] } },
			options: [
				{
					name: "Get US Weather Current (NWS)",
					value: 'W01',
					description: "Fetch current/hourly weather for US coordinates via NWS-backed AgentMarket service. Not emergency advice. Direct prepaid ~\u20ac0.003/success.",
					action: "Get US Weather Current (NWS)",
				},				{
					name: "Get US Weather Forecast (NWS)",
					value: 'W02',
					description: "Fetch a US forecast for coordinates. Not emergency advice. Direct prepaid ~\u20ac0.004/success.",
					action: "Get US Weather Forecast (NWS)",
				}
			],
			default: 'W01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['geo'] } },
			options: [
				{
					name: "Calculate Great-Circle Distance",
					value: 'G01',
					description: "Compute great-circle distance between two latitude/longitude points in kilometers. Direct prepaid ~\u20ac0.003/success.",
					action: "Calculate Great-Circle Distance",
				}
			],
			default: 'G01',
		},
		{
			displayName: "Rows (JSON array)",
			name: "rows_json",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			description: "JSON array of objects, e.g. [{\"sku\":\"A\",\"price\":1}]. Prefer this for Google Sheets mapped data.",
			displayOptions: { show: { resource: ['data'], operation: ['A04'] } },
		},
		{
			displayName: "CSV text",
			name: "csv_text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			displayOptions: { show: { resource: ['data'], operation: ['A04'] } },
		},
		{
			displayName: "Format",
			name: "format",
			type: 'options',
			options: [
				{ name: "json", value: "json" },
				{ name: "csv", value: "csv" },
				{ name: "xlsx", value: "xlsx" }
			],
			default: "json",
			required: false,
			displayOptions: { show: { resource: ['data'], operation: ['A04'] } },
		},
		{
			displayName: "Catalog CSV text",
			name: "csv_text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: true,
			displayOptions: { show: { resource: ['commerce'], operation: ['B01'] } },
		},
		{
			displayName: "Format",
			name: "format",
			type: 'string',
			default: "csv",
			required: false,
			displayOptions: { show: { resource: ['commerce'], operation: ['B01'] } },
		},
		{
			displayName: "Website URL",
			name: "url",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['commerce'], operation: ['B02'] } },
		},
		{
			displayName: "Document text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Document (base64)",
			name: "document_b64",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Filename",
			name: "filename",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Format",
			name: "format",
			type: 'string',
			default: "txt",
			required: false,
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Limit",
			name: "limit",
			type: 'number',
			default: 5.0,
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NL01'] } },
		},
		{
			displayName: "Query",
			name: "q",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['news'], operation: ['NS01'] } },
		},
		{
			displayName: "limit",
			name: "limit",
			type: 'number',
			default: 5.0,
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NS01'] } },
		},
		{
			displayName: "Topic filter",
			name: "topic",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NS01'] } },
		},
		{
			displayName: "Source filter",
			name: "source",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NS01'] } },
		},
		{
			displayName: "Topic",
			name: "topic",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['news'], operation: ['NT01'] } },
		},
		{
			displayName: "limit",
			name: "limit",
			type: 'number',
			default: 5.0,
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NT01'] } },
		},
		{
			displayName: "Source",
			name: "source",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['news'], operation: ['NR01'] } },
		},
		{
			displayName: "limit",
			name: "limit",
			type: 'number',
			default: 5.0,
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NR01'] } },
		},
		{
			displayName: "Title",
			name: "title",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NM01'] } },
		},
		{
			displayName: "Text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NM01'] } },
		},
		{
			displayName: "News Reference",
			name: "news_ref",
			type: 'string',
			default: "",
			required: false,
			description: "Optional archive news reference string (not a live dropdown \u2014 paste a known reference to avoid paid lookup calls).",
			displayOptions: { show: { resource: ['news'], operation: ['NM01'] } },
		},
		{
			displayName: "Claim",
			name: "claim",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: true,
			displayOptions: { show: { resource: ['news'], operation: ['NV01'] } },
		},
		{
			displayName: "text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NV01'] } },
		},
		{
			displayName: "News Reference",
			name: "news_ref",
			type: 'string',
			default: "",
			required: false,
			description: "Optional archive news reference string. No dynamic lookup (avoids unexpected paid calls).",
			displayOptions: { show: { resource: ['news'], operation: ['NV01'] } },
		},
		{
			displayName: "Since (Unix seconds)",
			name: "since_ts",
			type: 'number',
			default: 0.0,
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NC01'] } },
		},
		{
			displayName: "limit",
			name: "limit",
			type: 'number',
			default: 10.0,
			required: false,
			displayOptions: { show: { resource: ['news'], operation: ['NC01'] } },
		},
		{
			displayName: "Pair",
			name: "pair",
			type: 'string',
			default: "ETH-USD",
			required: true,
			displayOptions: { show: { resource: ['crypto'], operation: ['C01'] } },
		},
		{
			displayName: "Symbol",
			name: "symbol",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C01'] } },
		},
		{
			displayName: "Address",
			name: "address",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['crypto'], operation: ['C02'] } },
		},
		{
			displayName: "Token",
			name: "token",
			type: 'string',
			default: "native",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C02'] } },
		},
		{
			displayName: "Chain",
			name: "chain",
			type: 'string',
			default: "base",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C02'] } },
		},
		{
			displayName: "Transaction hash",
			name: "tx_hash",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['crypto'], operation: ['C03'] } },
		},
		{
			displayName: "chain",
			name: "chain",
			type: 'string',
			default: "base",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C03'] } },
		},
		{
			displayName: "chain",
			name: "chain",
			type: 'string',
			default: "base",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C04'] } },
		},
		{
			displayName: "Address",
			name: "address",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['crypto'], operation: ['C05'] } },
		},
		{
			displayName: "chain",
			name: "chain",
			type: 'string',
			default: "base",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C05'] } },
		},
		{
			displayName: "network",
			name: "network",
			type: 'string',
			default: "eip155:8453",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C06'] } },
		},
		{
			displayName: "amount",
			name: "amount",
			type: 'string',
			default: "0.002",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "Asset address",
			name: "asset",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "network",
			name: "network",
			type: 'string',
			default: "eip155:8453",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "Pay-to address",
			name: "payTo",
			type: 'string',
			default: "",
			required: false,
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "Text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: true,
			displayOptions: { show: { resource: ['crypto'], operation: ['C08'] } },
		},
		{
			displayName: "Challenge JSON",
			name: "challenge_json",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			required: false,
			description: "Paste the challenge object as JSON text.",
			displayOptions: { show: { resource: ['payments'], operation: ['P01'] } },
		},
		{
			displayName: "Transaction hash",
			name: "tx_hash",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['payments'], operation: ['P02'] } },
		},
		{
			displayName: "Expected pay-to address",
			name: "pay_to",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['payments'], operation: ['P02'] } },
		},
		{
			displayName: "Latitude",
			name: "lat",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W01'] } },
		},
		{
			displayName: "Longitude",
			name: "lon",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W01'] } },
		},
		{
			displayName: "Latitude",
			name: "lat",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W02'] } },
		},
		{
			displayName: "Longitude",
			name: "lon",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W02'] } },
		},
		{
			displayName: "Latitude 1",
			name: "lat1",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		{
			displayName: "Longitude 1",
			name: "lon1",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		{
			displayName: "Latitude 2",
			name: "lat2",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		{
			displayName: "Longitude 2",
			name: "lon2",
			type: 'number',
			default: 0.0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;
				const sku = SKUS[operation];
				if (!sku) {
					throw new NodeOperationError(this.getNode(), `Unknown operation ${operation}`, {
						itemIndex: i,
					});
				}

				const raw: IDataObject = {};
				for (const field of sku.fields) {
					raw[field] = this.getNodeParameter(field, i);
				}

				const body = cleanBody(raw);
				const response = await agentMarketApiRequest.call(this, sku, body, i);
				returnData.push({
					json: {
						...(response as IDataObject),
						_agentmarket: {
							sku: sku.id,
							path: sku.path,
							direct_eur_listino: sku.direct_eur,
							billing_note:
								'One Direct prepaid debit per input item on successful call; Idempotency-Key prevents double charge on retry.',
						},
					},
					pairedItem: { item: i },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}
}
