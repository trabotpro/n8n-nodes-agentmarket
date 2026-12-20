# @agentmarket-ai/n8n-nodes-agentmarket

n8n community node for [AgentMarket](https://relayrace.info/agentmarket). It exposes 24 commercial operations.

| | |
|---|---|
| Package | `@agentmarket-ai/n8n-nodes-agentmarket` |
| License | MIT |
| Recommended auth | RapidAPI Hub key for [agentmarket1](https://rapidapi.com/FabioBersani/api/agentmarket1) |
| Direct auth | AgentMarket Direct `am_` is not publicly available |
| Operations | 24 |
| Runtime dependencies | none |

This package is not an n8n verified community node until n8n approves it in the Creator Portal.

## Install on self-hosted n8n

Unverified community nodes can be installed on self-hosted n8n. They are not available in n8n Cloud until verification.

GUI: Settings → Community nodes → Install → `@agentmarket-ai/n8n-nodes-agentmarket`

```bash
npm install @agentmarket-ai/n8n-nodes-agentmarket
```

## Authentication

1. Subscribe on RapidAPI: https://rapidapi.com/FabioBersani/api/agentmarket1
2. Copy your personal `X-RapidAPI-Key`.
3. In n8n, create an **AgentMarket API** credential.
4. Set Auth Mode to **RapidAPI Hub (Recommended)**.
5. Paste the RapidAPI key.

The credential test calls a free endpoint and requires the key to be accepted:

- RapidAPI: `GET https://agentmarket1.p.rapidapi.com/healthz`
- Direct: `GET https://relayrace.info/agentmarket/v1/direct/whoami`
- Direct with Local TEST Base URL: `GET /health` on loopback only

Local TEST Base URL accepts only `http://127.0.0.1:<port>` or `http://localhost:<port>` with port 1024-65535, and only in Direct mode. RapidAPI mode does not send the Hub key to that URL. Redirects are not followed.

A missing or invalid key fails the test. The public origin `GET /healthz` is not used, because it succeeds without a key. The test does not call a paid SKU.

Do not paste a RapidAPI proxy secret, admin token, wallet private key, or another merchant's credential.

See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md).

## Operations

The node covers data validation, catalog audit, site monitor, document extraction, news archive operations, crypto reads, payment inspection, weather, and geo distance. The operation list is in `catalog.json`.

Each input item produces one commercial call. Requests send an `Idempotency-Key`.

NC01 accepts `since_ts` or `since`. If both are sent, they must match.

D01 accepts `document_b64` or `content_b64`. If both are sent, they must match.

## Billing

LIVE catalog prices are the x402 USDC amounts published at https://relayrace.info/agentmarket/.well-known/x402. This package records those LIVE amounts as catalog reference only.

- RapidAPI bills the subscriber under the Hub plan.
- Direct prepaid is not publicly available.
- This package does not publish a checkout.

## Support

- Site: https://relayrace.info/agentmarket
- RapidAPI: https://rapidapi.com/FabioBersani/api/agentmarket1
- Email: support@trabotpro.it

## Verification status

npm publication is not n8n verification. From 1 May 2026, Creator Portal verification requires a public GitHub repository and a GitHub Actions publish with npm provenance. This package must not be described as officially verified before n8n approval.
