# Authentication

## Recommended — RapidAPI Hub

1. Open https://rapidapi.com/FabioBersani/api/agentmarket1
2. Subscribe on the Hub plan available to your RapidAPI account.
3. Copy your personal **X-RapidAPI-Key**.
4. In n8n → Credentials → **AgentMarket API**:
   - Auth Mode = **RapidAPI Hub (Recommended)**
   - API Key = RapidAPI key

Calls go to `https://agentmarket1.p.rapidapi.com` with `X-RapidAPI-Key` and `X-RapidAPI-Host`.
Billing is on RapidAPI Hub.

## Direct (`am_`) — not publicly available

AgentMarket Direct prepaid is not publicly available. Checkout and register are disabled. Do not present Direct as the current commercial path.

The credential form still contains the Direct mode so an existing `am_` key can be recognized. Direct calls, when explicitly selected, go to `https://relayrace.info/agentmarket` with `X-API-Key`.

## Credential test

The test does not call a paid operation.

- RapidAPI mode calls free `GET /healthz` on `https://agentmarket1.p.rapidapi.com`. RapidAPI rejects a missing or invalid key before the origin health check.
- Direct mode calls free `GET /v1/direct/whoami` on `https://relayrace.info/agentmarket`. An invalid key returns HTTP 401.

The public origin `GET /healthz` is not used as the credential test, because it returns HTTP 200 without a key.

## Support

Email: support@trabotpro.it

## Forbidden

- Proxy Secret
- Admin tokens
- Shared owner wallets / private keys
- Pasting other merchants’ credentials
