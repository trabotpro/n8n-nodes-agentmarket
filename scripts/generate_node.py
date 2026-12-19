#!/usr/bin/env python3
"""Generate AgentMarket.node.ts from catalog.json (Zapier-aligned Direct SKUs)."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))

RESOURCE_MAP = {
    "A04": ("data", "Data"),
    "B01": ("commerce", "Commerce"),
    "B02": ("commerce", "Commerce"),
    "D01": ("documents", "Documents"),
    "NL01": ("news", "News"),
    "NS01": ("news", "News"),
    "NT01": ("news", "News"),
    "NR01": ("news", "News"),
    "NM01": ("news", "News"),
    "NV01": ("news", "News"),
    "NC01": ("news", "News"),
    "C01": ("crypto", "Crypto"),
    "C02": ("crypto", "Crypto"),
    "C03": ("crypto", "Crypto"),
    "C04": ("crypto", "Crypto"),
    "C05": ("crypto", "Crypto"),
    "C06": ("crypto", "Crypto"),
    "C07": ("crypto", "Crypto"),
    "C08": ("crypto", "Crypto"),
    "P01": ("payments", "Payments"),
    "P02": ("payments", "Payments"),
    "W01": ("weather", "Weather"),
    "W02": ("weather", "Weather"),
    "G01": ("geo", "Geo"),
}


def ts_escape(s: str) -> str:
    return json.dumps(s, ensure_ascii=True)


def field_prop(sku_id: str, resource: str, f: dict, required: bool) -> str:
    key = f["key"]
    label = f.get("label") or key
    ftype = f.get("type") or "string"
    n8n_type = {
        "text": "string",
        "string": "string",
        "integer": "number",
        "number": "number",
        "boolean": "boolean",
        "password": "string",
    }.get(ftype, "string")
    type_options = ""
    if ftype == "text":
        type_options = "\n\t\t\ttypeOptions: { rows: 4 },"
    default = f.get("default", "" if n8n_type == "string" else 0)
    if n8n_type == "string":
        default_js = json.dumps("" if default == "" else str(default))
    elif n8n_type == "number":
        try:
            default_js = str(float(default)) if default != "" else "0"
        except (TypeError, ValueError):
            default_js = "0"
    else:
        default_js = "false"
    help_text = f.get("helpText")
    desc = f"\n\t\t\tdescription: {ts_escape(help_text)}," if help_text else ""
    choices = f.get("choices")
    if choices:
        opts = ",\n\t\t\t\t".join(
            f"{{ name: {ts_escape(c)}, value: {ts_escape(c)} }}" for c in choices
        )
        d0 = str(default) if default not in ("", None) else choices[0]
        return f"""\t\t{{
\t\t\tdisplayName: {ts_escape(label)},
\t\t\tname: {ts_escape(key)},
\t\t\ttype: 'options',
\t\t\toptions: [
\t\t\t\t{opts}
\t\t\t],
\t\t\tdefault: {ts_escape(d0)},
\t\t\trequired: {str(required).lower()},{desc}
\t\t\tdisplayOptions: {{ show: {{ resource: ['{resource}'], operation: ['{sku_id}'] }} }},
\t\t}},"""

    return f"""\t\t{{
\t\t\tdisplayName: {ts_escape(label)},
\t\t\tname: {ts_escape(key)},
\t\t\ttype: '{n8n_type}',{type_options}
\t\t\tdefault: {default_js},
\t\t\trequired: {str(required).lower()},{desc}
\t\t\tdisplayOptions: {{ show: {{ resource: ['{resource}'], operation: ['{sku_id}'] }} }},
\t\t}},"""


def main() -> None:
    resources = []
    seen = set()
    for sku in CATALOG["skus"]:
        rid, rlabel = RESOURCE_MAP[sku["id"]]
        if rid not in seen:
            seen.add(rid)
            resources.append((rid, rlabel))

    resource_options = ",\n\t\t\t\t".join(
        f"{{ name: {ts_escape(lab)}, value: {ts_escape(rid)} }}" for rid, lab in resources
    )

    by_res: dict[str, list] = {}
    for sku in CATALOG["skus"]:
        rid, _ = RESOURCE_MAP[sku["id"]]
        by_res.setdefault(rid, []).append(sku)

    op_props = []
    for rid, skus in by_res.items():
        opts = []
        for sku in skus:
            price = sku.get("direct_eur", "?")
            opts.append(
                f"""\t\t\t\t{{
\t\t\t\t\tname: {ts_escape(sku['label'])},
\t\t\t\t\tvalue: '{sku["id"]}',
\t\t\t\t\tdescription: {ts_escape(sku['description'] + f' Direct prepaid ~€{price}/success.')},
\t\t\t\t\taction: {ts_escape(sku['label'])},
\t\t\t\t}}"""
            )
        op_props.append(
            f"""\t\t{{
\t\t\tdisplayName: 'Operation',
\t\t\tname: 'operation',
\t\t\ttype: 'options',
\t\t\tnoDataExpression: true,
\t\t\tdisplayOptions: {{ show: {{ resource: ['{rid}'] }} }},
\t\t\toptions: [
{','.join(opts)}
\t\t\t],
\t\t\tdefault: '{skus[0]["id"]}',
\t\t}},"""
        )

    field_blocks = []
    ops_map_entries = []
    for sku in CATALOG["skus"]:
        rid, _ = RESOURCE_MAP[sku["id"]]
        sid = sku["id"]
        price = sku.get("direct_eur", "?")
        keys = [f["key"] for f in (sku.get("required") or []) + (sku.get("optional") or [])]
        keys_js = json.dumps(keys)
        ops_map_entries.append(
            f"\t{sid}: {{ id: '{sid}', path: {ts_escape(sku['path'])}, method: 'POST', direct_eur: {ts_escape(str(price))}, label: {ts_escape(sku['label'])}, fields: {keys_js} as string[] }},"
        )
        for f in sku.get("required") or []:
            field_blocks.append(field_prop(sid, rid, f, True))
        for f in sku.get("optional") or []:
            field_blocks.append(field_prop(sid, rid, f, False))

    content = f"""import type {{
\tIDataObject,
\tIExecuteFunctions,
\tINodeExecutionData,
\tINodeType,
\tINodeTypeDescription,
}} from 'n8n-workflow';
import {{ NodeOperationError }} from 'n8n-workflow';
import {{ agentMarketApiRequest, cleanBody, type SkuSpec }} from './GenericFunctions';

type SkuDef = SkuSpec & {{ fields: string[] }};

const SKUS: Record<string, SkuDef> = {{
{chr(10).join(ops_map_entries)}
}};

/**
 * AgentMarket commercial Community Node (local package — NOT npm published).
 * Auth: Direct prepaid am_ API key. Host fixed to official production URL.
 * Billing: one Direct debit per input item per execution (Idempotency-Key).
 * No dynamic dropdowns that call paid AgentMarket endpoints.
 */
export class AgentMarket implements INodeType {{
\tdescription: INodeTypeDescription = {{
\t\tdisplayName: 'AgentMarket',
\t\tname: 'agentMarket',
\t\ticon: 'file:agentmarket.temporary.svg',
\t\tgroup: ['transform'],
\t\tversion: 1,
\t\tsubtitle: '={{{{ $parameter[\"operation\"] + \" · \" + $parameter[\"resource\"] }}}}',
\t\tdescription:
\t\t\t'Call AgentMarket commercial APIs with Direct prepaid credits (no crypto wallet required). Local community package — not published.',
\t\tdefaults: {{ name: 'AgentMarket' }},
\t\tinputs: ['main'],
\t\toutputs: ['main'],
\t\tcredentials: [{{ name: 'agentMarketApi', required: true }}],
\t\tproperties: [
\t\t\t{{
\t\t\t\tdisplayName: 'Resource',
\t\t\t\tname: 'resource',
\t\t\t\ttype: 'options',
\t\t\t\tnoDataExpression: true,
\t\t\t\toptions: [
\t\t\t\t\t{resource_options}
\t\t\t\t],
\t\t\t\tdefault: 'data',
\t\t\t}},
{chr(10).join(op_props)}
{chr(10).join(field_blocks)}
\t\t],
\t}};

\tasync execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {{
\t\tconst items = this.getInputData();
\t\tconst returnData: INodeExecutionData[] = [];

\t\tfor (let i = 0; i < items.length; i++) {{
\t\t\ttry {{
\t\t\t\tconst operation = this.getNodeParameter('operation', i) as string;
\t\t\t\tconst sku = SKUS[operation];
\t\t\t\tif (!sku) {{
\t\t\t\t\tthrow new NodeOperationError(this.getNode(), `Unknown operation ${{operation}}`, {{
\t\t\t\t\t\titemIndex: i,
\t\t\t\t\t}});
\t\t\t\t}}

\t\t\t\tconst raw: IDataObject = {{}};
\t\t\t\tfor (const field of sku.fields) {{
\t\t\t\t\traw[field] = this.getNodeParameter(field, i);
\t\t\t\t}}

\t\t\t\tconst body = cleanBody(raw);
\t\t\t\tconst response = await agentMarketApiRequest.call(this, sku, body, i);
\t\t\t\treturnData.push({{
\t\t\t\t\tjson: {{
\t\t\t\t\t\t...(response as IDataObject),
\t\t\t\t\t\t_agentmarket: {{
\t\t\t\t\t\t\tsku: sku.id,
\t\t\t\t\t\t\tpath: sku.path,
\t\t\t\t\t\t\tdirect_eur_listino: sku.direct_eur,
\t\t\t\t\t\t\tbilling_note:
\t\t\t\t\t\t\t\t'One Direct prepaid debit per input item on successful call; Idempotency-Key prevents double charge on retry.',
\t\t\t\t\t\t}},
\t\t\t\t\t}},
\t\t\t\t\tpairedItem: {{ item: i }},
\t\t\t\t}});
\t\t\t}} catch (error) {{
\t\t\t\tif (this.continueOnFail()) {{
\t\t\t\t\treturnData.push({{
\t\t\t\t\t\tjson: {{ error: (error as Error).message }},
\t\t\t\t\t\tpairedItem: {{ item: i }},
\t\t\t\t\t}});
\t\t\t\t\tcontinue;
\t\t\t\t}}
\t\t\t\tthrow error;
\t\t\t}}
\t\t}}

\t\treturn [returnData];
\t}}
}}
"""

    out = ROOT / "nodes" / "AgentMarket" / "AgentMarket.node.ts"
    out.write_text(content, encoding="utf-8", newline="\n")
    print(f"wrote {out} skus={len(CATALOG['skus'])} resources={len(resources)}")


if __name__ == "__main__":
    main()
