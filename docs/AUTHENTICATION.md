# Authentication guide (FCA003)

## Recommended — RapidAPI Hub

1. Open https://rapidapi.com/FabioBersani/api/agentmarket1  
2. Subscribe (Pay per Use / free tier if available).  
3. Copy your personal **X-RapidAPI-Key**.  
4. In n8n → Credentials → **AgentMarket API**:  
   - Auth Mode = **RapidAPI Hub (recommended)**  
   - API Key = RapidAPI key  

Calls go to `https://agentmarket1.p.rapidapi.com` with `X-RapidAPI-Key` + `X-RapidAPI-Host`.  
Billing is on RapidAPI Hub — not AgentMarket Direct prepaid.

## Deferred — AgentMarket Direct (`am_`)

Direct prepaid (`am_` keys + Stripe LIVE top-up) remains in the credential UI but **Stripe LIVE is deferred** by Owner mandate. Do not present Direct as the default commercial path until Stripe is authorized.

Legacy steps (when Direct is re-enabled):

1. Portal https://relayrace.info/agentmarket/portal/  
2. Issue `am_` key  
3. Auth Mode = Direct  

## Forbidden

- Proxy Secret  
- Admin tokens  
- Shared owner wallets / private keys  
- Pasting other merchants’ credentials  

Credential test uses free `GET /healthz` on the official origin.
