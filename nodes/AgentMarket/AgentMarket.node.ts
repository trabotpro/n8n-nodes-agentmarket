import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { agentMarketApiRequest, cleanBody, type SkuSpec } from './GenericFunctions';

type SkuDef = SkuSpec & { fields: string[] };

const SKUS: Record<string, SkuDef> = {
	A04: { id: 'A04', path: "/v1/data/validate", method: 'POST', live_usdc: "0.003", label: "Validate Structured Data", fields: ["rows_json", "csv_text", "format"] as string[] },
	B01: { id: 'B01', path: "/v1/b2b/catalog_audit", method: 'POST', live_usdc: "0.010", label: "Audit E-Commerce Catalog", fields: ["csv_text", "format"] as string[] },
	B02: { id: 'B02', path: "/v1/b2b/site_monitor", method: 'POST', live_usdc: "0.003", label: "Check Website Health (One-Shot)", fields: ["url"] as string[] },
	D01: { id: 'D01', path: "/v1/documents/extract", method: 'POST', live_usdc: "0.015", label: "Extract Document Text and Tables", fields: ["text", "content_b64", "document_b64", "filename", "format"] as string[] },
	NL01: { id: 'NL01', path: "/v1/news/latest", method: 'POST', live_usdc: "0.004", label: "Find Latest News", fields: ["limit"] as string[] },
	NS01: { id: 'NS01', path: "/v1/news/search", method: 'POST', live_usdc: "0.004", label: "Find News by Search Query", fields: ["q", "limit", "topic", "source"] as string[] },
	NT01: { id: 'NT01', path: "/v1/news/by_topic", method: 'POST', live_usdc: "0.004", label: "Find News by Topic", fields: ["topic", "limit"] as string[] },
	NR01: { id: 'NR01', path: "/v1/news/by_source", method: 'POST', live_usdc: "0.004", label: "Find News by Source", fields: ["source", "limit"] as string[] },
	NM01: { id: 'NM01', path: "/v1/news/summary", method: 'POST', live_usdc: "0.005", label: "Summarize News Item", fields: ["title", "text", "news_ref"] as string[] },
	NV01: { id: 'NV01', path: "/v1/news/verify", method: 'POST', live_usdc: "0.004", label: "Verify News Claim", fields: ["claim", "text", "news_ref"] as string[] },
	NC01: { id: 'NC01', path: "/v1/news/changes", method: 'POST', live_usdc: "0.004", label: "Find News Changes Since Timestamp", fields: ["since", "since_ts", "limit"] as string[] },
	C01: { id: 'C01', path: "/v1/crypto/price", method: 'POST', live_usdc: "0.002", label: "Get On-Chain Indicative Price", fields: ["pair", "symbol"] as string[] },
	C02: { id: 'C02', path: "/v1/crypto/balance", method: 'POST', live_usdc: "0.003", label: "Get Public Address Balance", fields: ["address", "asset_symbol", "chain"] as string[] },
	C03: { id: 'C03', path: "/v1/crypto/tx", method: 'POST', live_usdc: "0.005", label: "Verify On-Chain Transaction", fields: ["tx_hash", "chain"] as string[] },
	C04: { id: 'C04', path: "/v1/crypto/gas", method: 'POST', live_usdc: "0.002", label: "Get Network Gas Snapshot", fields: ["chain"] as string[] },
	C05: { id: 'C05', path: "/v1/crypto/address_validate", method: 'POST', live_usdc: "0.003", label: "Validate Blockchain Address", fields: ["address", "chain"] as string[] },
	C06: { id: 'C06', path: "/v1/crypto/network", method: 'POST', live_usdc: "0.003", label: "Get Blockchain Network Intelligence", fields: ["network"] as string[] },
	C07: { id: 'C07', path: "/v1/payments/quote_intel", method: 'POST', live_usdc: "0.004", label: "Get Payment Quote Intelligence", fields: ["amount", "asset", "network", "payTo"] as string[] },
	C08: { id: 'C08', path: "/v1/crypto/hash", method: 'POST', live_usdc: "0.002", label: "Compute Content Integrity Digest", fields: ["text"] as string[] },
	P01: { id: 'P01', path: "/v1/payments/x402_inspect", method: 'POST', live_usdc: "0.005", label: "Inspect X402 Challenge", fields: ["challenge_json"] as string[] },
	P02: { id: 'P02', path: "/v1/payments/usdc_transfer_verify", method: 'POST', live_usdc: "0.008", label: "Verify USDC Transfer (Base)", fields: ["tx_hash", "pay_to"] as string[] },
	W01: { id: 'W01', path: "/v1/weather/current", method: 'POST', live_usdc: "0.002", label: "Get US Weather Current (NWS)", fields: ["lat", "lon"] as string[] },
	W02: { id: 'W02', path: "/v1/weather/forecast", method: 'POST', live_usdc: "0.003", label: "Get US Weather Forecast (NWS)", fields: ["lat", "lon"] as string[] },
	G01: { id: 'G01', path: "/v1/geo/distance", method: 'POST', live_usdc: "0.002", label: "Calculate Great-Circle Distance", fields: ["lat1", "lon1", "lat2", "lon2"] as string[] },
};

/**
 * AgentMarket commercial Community Node.
 * Auth: RapidAPI Hub key recommended. Direct am_ is not publicly available.
 * Hosts are fixed. No dynamic dropdowns that call paid AgentMarket endpoints.
 */
export class AgentMarket implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'AgentMarket',
		name: 'agentMarket',
		icon: { light: 'file:agentmarket.temporary.svg', dark: 'file:agentmarket.temporary.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter["operation"] + " · " + $parameter["resource"] }}',
		description:
			'Call AgentMarket commercial APIs. Recommended auth is a RapidAPI Hub key. Direct prepaid is not publicly available.',
		defaults: { name: 'AgentMarket' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'agentMarketApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: "Commerce", value: "commerce" },
				{ name: "Crypto", value: "crypto" },
				{ name: "Data", value: "data" },
				{ name: "Documents", value: "documents" },
				{ name: "Geo", value: "geo" },
				{ name: "News", value: "news" },
				{ name: "Payments", value: "payments" },
				{ name: "Weather", value: "weather" }
				],
				default: 'data',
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
					description: "Review a product catalog for missing titles, bad prices, broken image hints, and other listing hygiene issues. Useful after Shopify or Sheets exports. LIVE catalog reference: 0.010 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Audit e commerce catalog",
				},
				{
					name: "Check Website Health (One-Shot)",
					value: 'B02',
					description: "Run a single availability/TLS/timing check against a public HTTPS URL. Good for scheduled uptime-style alerts without continuous polling inside AgentMarket. LIVE catalog reference: 0.003 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Check website health one shot",
				}
			],
			default: 'B01',
		},
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: ['crypto'] } },
			options: [
				{
					name: "Compute Content Integrity Digest",
					value: 'C08',
					description: "Compute a content integrity digest for supplied text. Not a timestamping or legal evidence service. LIVE catalog reference: 0.002 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Compute content integrity digest",
				},
				{
					name: "Get Blockchain Network Intelligence",
					value: 'C06',
					description: "Return indicative network metadata for a supported chain identifier. Not trading advice. LIVE catalog reference: 0.003 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get blockchain network intelligence",
				},
				{
					name: "Get Network Gas Snapshot",
					value: 'C04',
					description: "Return a current gas/base-fee style snapshot for a supported chain. Indicative only. LIVE catalog reference: 0.002 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get network gas snapshot",
				},
				{
					name: "Get On-Chain Indicative Price",
					value: 'C01',
					description: "Fetch an indicative spot price for a pair such as ETH-USD. Not trading advice. LIVE catalog reference: 0.002 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get on chain indicative price",
				},
				{
					name: "Get Payment Quote Intelligence",
					value: 'C07',
					description: "Inspect indicative payment-quote fields for an amount/asset/network/payTo tuple. Does not execute payment. LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get payment quote intelligence",
				},
				{
					name: "Get Public Address Balance",
					value: 'C02',
					description: "Read a public chain balance for an address (native or token). Read-only; no transfers. LIVE catalog reference: 0.003 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get public address balance",
				},
				{
					name: "Validate Blockchain Address",
					value: 'C05',
					description: "Validate address format/checksum for a supported chain. Does not prove ownership or send funds. LIVE catalog reference: 0.003 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Validate blockchain address",
				},
				{
					name: "Verify On-Chain Transaction",
					value: 'C03',
					description: "Look up a transaction hash and report receipt/status. Verification only \u2014 does not send funds. LIVE catalog reference: 0.005 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Verify on chain transaction",
				}
			],
			default: 'C01',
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
					description: "Check rows of CSV or JSON for missing values, type issues, and basic data-quality problems. Returns a clear report you can use in later workflow steps. LIVE catalog reference: 0.003 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Validate structured data",
				}
			],
			default: 'A04',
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
					description: "Extract text and simple tables from pasted document content (or base64). Designed for Drive/email text hand-off \u2014 keep payloads under Gateway size limits. LIVE catalog reference: 0.015 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Extract document text and tables",
				}
			],
			default: 'D01',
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
					description: "Compute great-circle distance between two latitude/longitude points in kilometers. LIVE catalog reference: 0.002 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Calculate great circle distance",
				}
			],
			default: 'G01',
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
					description: "Fetch the newest items from the AgentMarket news archive with provenance metadata. LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Find latest news",
				},
				{
					name: "Find News by Search Query",
					value: 'NS01',
					description: "Search the AgentMarket news archive by keyword. Returns matching items for downstream filtering. LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Find news by search query",
				},
				{
					name: "Find News by Source",
					value: 'NR01',
					description: "List archive items from a named source (for example SEC). LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Find news by source",
				},
				{
					name: "Find News by Topic",
					value: 'NT01',
					description: "List archive items for a topic slug such as blockchain_crypto. LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Find news by topic",
				},
				{
					name: "Find News Changes Since Timestamp",
					value: 'NC01',
					description: "Return archive deltas since a Unix timestamp. Does not invent changes. LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Find news changes since timestamp",
				},
				{
					name: "Summarize News Item",
					value: 'NM01',
					description: "Produce a heuristic summary that separates facts_from_source from inferences. Not a legal or investment opinion. LIVE catalog reference: 0.005 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Summarize news item",
				},
				{
					name: "Verify News Claim",
					value: 'NV01',
					description: "Heuristically check a claim against provided text or archive context. Never upgrades HEURISTIC to CERTAIN. LIVE catalog reference: 0.004 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Verify news claim",
				}
			],
			default: 'NL01',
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
					description: "Structurally inspect an x402 payment challenge JSON. Does not pay or settle. LIVE catalog reference: 0.005 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Inspect x402 challenge",
				},
				{
					name: "Verify USDC Transfer (Base)",
					value: 'P02',
					description: "Verify whether a Base USDC transfer matches an expected pay-to address. Read-only verification \u2014 does not move funds. LIVE catalog reference: 0.008 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Verify usdc transfer base",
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
					description: "Fetch current/hourly weather for US coordinates via NWS-backed AgentMarket service. Not emergency advice. LIVE catalog reference: 0.002 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get us weather current nws",
				},
				{
					name: "Get US Weather Forecast (NWS)",
					value: 'W02',
					description: "Fetch a US forecast for coordinates. Not emergency advice. LIVE catalog reference: 0.003 USDC via x402. RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available.",
					action: "Get us weather forecast nws",
				}
			],
			default: 'W01',
		},
		{
			displayName: "Rows (JSON Array)",
			name: "rows_json",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			description: "JSON array of objects, e.g. [{\"sku\":\"A\",\"price\":1}]. Prefer this for Google Sheets mapped data.",
			displayOptions: { show: { resource: ['data'], operation: ['A04'] } },
		},
		{
			displayName: "CSV Text",
			name: "csv_text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			displayOptions: { show: { resource: ['data'], operation: ['A04'] } },
		},
		{
			displayName: "Format",
			name: "format",
			type: 'options',
			options: [
				{ name: "Json", value: "json" },
				{ name: "Csv", value: "csv" },
				{ name: "Xlsx", value: "xlsx" }
			],
			default: "json",
			displayOptions: { show: { resource: ['data'], operation: ['A04'] } },
		},
		{
			displayName: "Catalog CSV Text",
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
			displayName: "Document Text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Content Base64",
			name: "content_b64",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			description: "Base64 alias of document_b64. If both are sent they must match.",
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Document (Base64)",
			name: "document_b64",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			description: "Base64 document. Alias content_b64 is also accepted. If both are sent they must match.",
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Filename",
			name: "filename",
			type: 'string',
			default: "",
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Format",
			name: "format",
			type: 'string',
			default: "txt",
			displayOptions: { show: { resource: ['documents'], operation: ['D01'] } },
		},
		{
			displayName: "Limit",
			name: "limit",
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: "Max number of results to return",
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
			displayName: "Limit",
			name: "limit",
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: "Max number of results to return",
			displayOptions: { show: { resource: ['news'], operation: ['NS01'] } },
		},
		{
			displayName: "Topic Filter",
			name: "topic",
			type: 'string',
			default: "",
			displayOptions: { show: { resource: ['news'], operation: ['NS01'] } },
		},
		{
			displayName: "Source Filter",
			name: "source",
			type: 'string',
			default: "",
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
			displayName: "Limit",
			name: "limit",
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: "Max number of results to return",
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
			displayName: "Limit",
			name: "limit",
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: "Max number of results to return",
			displayOptions: { show: { resource: ['news'], operation: ['NR01'] } },
		},
		{
			displayName: "Title",
			name: "title",
			type: 'string',
			default: "",
			displayOptions: { show: { resource: ['news'], operation: ['NM01'] } },
		},
		{
			displayName: "Text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			displayOptions: { show: { resource: ['news'], operation: ['NM01'] } },
		},
		{
			displayName: "News Reference",
			name: "news_ref",
			type: 'string',
			default: "",
			description: "Optional archive news reference string (not a live dropdown \u2014 paste a known reference to avoid paid lookup calls)",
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
			displayName: "Text",
			name: "text",
			type: 'string',
			typeOptions: { rows: 4 },
			default: "",
			displayOptions: { show: { resource: ['news'], operation: ['NV01'] } },
		},
		{
			displayName: "News Reference",
			name: "news_ref",
			type: 'string',
			default: "",
			description: "Optional archive news reference string. No dynamic lookup (avoids unexpected paid calls).",
			displayOptions: { show: { resource: ['news'], operation: ['NV01'] } },
		},
		{
			displayName: "Since",
			name: "since",
			type: 'number',
			default: 0,
			description: "Unix timestamp alias of since_ts. If both are sent they must match.",
			displayOptions: { show: { resource: ['news'], operation: ['NC01'] } },
		},
		{
			displayName: "Since (Unix Seconds)",
			name: "since_ts",
			type: 'number',
			default: 0,
			description: "Unix timestamp. Alias since is also accepted. If both are sent they must match.",
			displayOptions: { show: { resource: ['news'], operation: ['NC01'] } },
		},
		{
			displayName: "Limit",
			name: "limit",
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: "Max number of results to return",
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
			name: "asset_symbol",
			type: 'string',
			default: "native",
			displayOptions: { show: { resource: ['crypto'], operation: ['C02'] } },
		},
		{
			displayName: "Chain",
			name: "chain",
			type: 'string',
			default: "base",
			displayOptions: { show: { resource: ['crypto'], operation: ['C02'] } },
		},
		{
			displayName: "Transaction Hash",
			name: "tx_hash",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['crypto'], operation: ['C03'] } },
		},
		{
			displayName: "Chain",
			name: "chain",
			type: 'string',
			default: "base",
			displayOptions: { show: { resource: ['crypto'], operation: ['C03'] } },
		},
		{
			displayName: "Chain",
			name: "chain",
			type: 'string',
			default: "base",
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
			displayName: "Chain",
			name: "chain",
			type: 'string',
			default: "base",
			displayOptions: { show: { resource: ['crypto'], operation: ['C05'] } },
		},
		{
			displayName: "Network",
			name: "network",
			type: 'string',
			default: "eip155:8453",
			displayOptions: { show: { resource: ['crypto'], operation: ['C06'] } },
		},
		{
			displayName: "Amount",
			name: "amount",
			type: 'string',
			default: "0.002",
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "Asset Address",
			name: "asset",
			type: 'string',
			default: "",
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "Network",
			name: "network",
			type: 'string',
			default: "eip155:8453",
			displayOptions: { show: { resource: ['crypto'], operation: ['C07'] } },
		},
		{
			displayName: "Pay-to Address",
			name: "payTo",
			type: 'string',
			default: "",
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
			description: "Paste the challenge object as JSON text",
			displayOptions: { show: { resource: ['payments'], operation: ['P01'] } },
		},
		{
			displayName: "Transaction Hash",
			name: "tx_hash",
			type: 'string',
			default: "",
			required: true,
			displayOptions: { show: { resource: ['payments'], operation: ['P02'] } },
		},
		{
			displayName: "Expected Pay-to Address",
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
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W01'] } },
		},
		{
			displayName: "Longitude",
			name: "lon",
			type: 'number',
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W01'] } },
		},
		{
			displayName: "Latitude",
			name: "lat",
			type: 'number',
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W02'] } },
		},
		{
			displayName: "Longitude",
			name: "lon",
			type: 'number',
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['weather'], operation: ['W02'] } },
		},
		{
			displayName: "Latitude 1",
			name: "lat1",
			type: 'number',
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		{
			displayName: "Longitude 1",
			name: "lon1",
			type: 'number',
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		{
			displayName: "Latitude 2",
			name: "lat2",
			type: 'number',
			default: 0,
			required: true,
			displayOptions: { show: { resource: ['geo'], operation: ['G01'] } },
		},
		{
			displayName: "Longitude 2",
			name: "lon2",
			type: 'number',
			default: 0,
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

				const body = cleanBody(raw, this.getNode(), i);
				const response = await agentMarketApiRequest.call(this, sku, body, i);
				returnData.push({
					json: {
						...(response as IDataObject),
						_agentmarket: {
							sku: sku.id,
							path: sku.path,
							live_usdc: sku.live_usdc,
							billing_note:
								'RapidAPI bills the subscriber on the Hub plan. Direct prepaid is not publicly available. Idempotency-Key prevents a double charge on retry.',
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
				const message = error instanceof Error ? error.message : String(error);
				throw new NodeOperationError(this.getNode(), message, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
