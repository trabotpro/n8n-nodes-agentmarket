# @agentmarket-ai/n8n-nodes-agentmarket

n8n community node for [AgentMarket](https://relayrace.info/agentmarket). It exposes 24 commercial operations.

| | |
|---|---|
| Package | `@agentmarket-ai/n8n-nodes-agentmarket` |
| License | MIT |
| Recommended auth | RapidAPI Hub key for [agentmarket1](https://rapidapi.com/FabioBersani/api/agentmarket1) |
| Deferred auth | AgentMarket Direct `am_` prepaid |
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
4. Set Auth Mode to **RapidAPI Hub (recommended)**.
5. Paste the RapidAPI key.

The credential test calls free `GET /healthz` on `https://relayrace.info/agentmarket`. It does not make a commercial debit.

Do not paste a RapidAPI proxy secret, admin token, wallet private key, or another merchant's credential.

Direct `am_` authentication remains in the credential form and is deferred while Direct prepaid is not the public commercial path.

See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md).

## Operations

The node covers data validation, catalog audit, site monitor, document extraction, news archive operations, crypto reads, payment inspection, weather, and geo distance. The operation list is in `catalog.json`.

Each input item produces one commercial call. Direct mode sends an `Idempotency-Key`.

## Billing

- RapidAPI bills the subscriber under the Hub plan.
- Direct prepaid is deferred.
- This package does not publish AgentMarket list prices as a checkout.

## Support

- Site: https://relayrace.info/agentmarket
- RapidAPI: https://rapidapi.com/FabioBersani/api/agentmarket1
- Email: support@relayrace.info

## Verification status

npm publication is not n8n verification. From 1 May 2026, Creator Portal verification requires a public GitHub repository and a GitHub Actions publish with npm provenance. This package must not be described as officially verified before n8n approval.
