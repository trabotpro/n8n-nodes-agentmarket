#!/usr/bin/env python3
"""Generate AgentMarket.node.ts from catalog.json using LIVE commercial metadata."""
from __future__ import annotations

import json
import subprocess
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

# n8n treats a parameter name containing "token" as a secret and requires password masking.
# The public ticker is not a secret. The API field stays token.
PARAM_NAME = {
    "token": "asset_symbol",
}


def ts_escape(s: str) -> str:
    return json.dumps(s, ensure_ascii=True)


def n8n_cases(values: list[str]) -> dict[str, dict[str, str]]:
    unique = sorted(set(values))
    script = (
        "const {sentenceCase}=require('sentence-case');"
        "const {titleCase}=require('title-case');"
        "const input=JSON.parse(require('fs').readFileSync(0,'utf8'));"
        "const out={};"
        "for (const value of input) out[value]={sentence:sentenceCase(value), title:titleCase(value)};"
        "process.stdout.write(JSON.stringify(out));"
    )
    completed = subprocess.run(
        ["node", "-e", script],
        input=json.dumps(unique),
        text=True,
        capture_output=True,
        cwd=ROOT,
        check=True,
    )
    return json.loads(completed.stdout)


def lint_description(text: str) -> str:
    cleaned = " ".join(str(text).split())
    eg_less = cleaned.replace("e.g.", "")
    parts = eg_less.split(". ")
    if len(parts) == 1:
        return cleaned[:-1] if cleaned.endswith(".") else cleaned
    if cleaned.endswith(".") or cleaned.endswith("</code>"):
        return cleaned
    return cleaned + "."


def field_prop(sku_id: str, resource: str, f: dict, required: bool, cases: dict) -> str:
    key = f["key"]
    param = PARAM_NAME.get(key, key)
    raw_label = f.get("label") or key
    label = cases[raw_label]["title"]
    ftype = f.get("type") or "string"
    is_limit = key == "limit"
    n8n_type = {
        "text": "string",
        "string": "string",
        "integer": "number",
        "number": "number",
        "boolean": "boolean",
        "password": "string",
    }.get(ftype, "string")
    if is_limit:
        n8n_type = "number"
    type_options = ""
    if ftype == "text":
        type_options = "\n\t\t\ttypeOptions: { rows: 4 },"
    elif is_limit:
        type_options = "\n\t\t\ttypeOptions: { minValue: 1 },"
    default = 50 if is_limit else f.get("default", "" if n8n_type == "string" else 0)
    if n8n_type == "string":
        default_js = json.dumps("" if default == "" else str(default))
    elif n8n_type == "number":
        try:
            default_js = str(int(default)) if float(default) == int(float(default)) else str(float(default))
        except (TypeError, ValueError):
            default_js = "0"
    else:
        default_js = "false"
    help_text = f.get("helpText")
    if is_limit:
        help_text = "Max number of results to return"
    if help_text and not is_limit:
        help_text = lint_description(str(help_text))
    desc = f"\n\t\t\tdescription: {ts_escape(help_text)}," if help_text else ""
    required_line = "\n\t\t\trequired: true," if required else ""
    choices = f.get("choices")
    if choices:
        opts = ",\n\t\t\t\t".join(
            f"{{ name: {ts_escape(cases[str(c)]['title'])}, value: {ts_escape(c)} }}" for c in choices
        )
        d0 = str(default) if default not in ("", None) else choices[0]
        return f"""\t\t{{
\t\t\tdisplayName: {ts_escape(label)},
\t\t\tname: {ts_escape(param)},
\t\t\ttype: 'options',
\t\t\toptions: [
\t\t\t\t{opts}
\t\t\t],
\t\t\tdefault: {ts_escape(d0)},{required_line}{desc}
\t\t\tdisplayOptions: {{ show: {{ resource: ['{resource}'], operation: ['{sku_id}'] }} }},
\t\t}},"""

    return f"""\t\t{{
\t\t\tdisplayName: {ts_escape(label)},
\t\t\tname: {ts_escape(param)},
\t\t\ttype: '{n8n_type}',{type_options}
\t\t\tdefault: {default_js},{required_line}{desc}
\t\t\tdisplayOptions: {{ show: {{ resource: ['{resource}'], operation: ['{sku_id}'] }} }},
\t\t}},"""


def commercial_description(sku: dict) -> str:
    price = sku["live_usdc"]
    base = str(sku["description"]).rstrip(".")
    return lint_description(
        f"{base}. LIVE catalog reference: {price} USDC via x402. "
        "RapidAPI calls are billed by the Hub plan. Direct prepaid is not publicly available"
    )


def collect_case_inputs() -> list[str]:
    values: list[str] = []
    for sku in CATALOG["skus"]:
        values.append(sku["label"])
        for field in (sku.get("required") or []) + (sku.get("optional") or []):
            values.append(field.get("label") or field["key"])
            for choice in field.get("choices") or []:
                values.append(str(choice))
    return values


def main() -> None:
    cases = n8n_cases(collect_case_inputs())
    resources = []
    seen = set()
    for sku in CATALOG["skus"]:
        rid, rlabel = RESOURCE_MAP[sku["id"]]
        if rid not in seen:
            seen.add(rid)
            resources.append((rid, rlabel))
    resources.sort(key=lambda item: item[1].lower())

    resource_options = ",\n\t\t\t\t".join(
        f"{{ name: {ts_escape(lab)}, value: {ts_escape(rid)} }}" for rid, lab in resources
    )

    by_res: dict[str, list] = {}
    for sku in CATALOG["skus"]:
        rid, _ = RESOURCE_MAP[sku["id"]]
        by_res.setdefault(rid, []).append(sku)
    for rid in by_res:
        by_res[rid].sort(key=lambda sku: cases[sku["label"]]["title"].lower())

    op_props = []
    for rid, _label in resources:
        skus = by_res[rid]
        opts = []
        for sku in skus:
            opts.append(
                f"""\t\t\t\t{{
\t\t\t\t\tname: {ts_escape(cases[sku['label']]['title'])},
\t\t\t\t\tvalue: '{sku["id"]}',
\t\t\t\t\tdescription: {ts_escape(commercial_description(sku))},
\t\t\t\t\taction: {ts_escape(cases[sku['label']]['sentence'])},
\t\t\t\t}}"""
            )
        preferred = {
            "data": "A04",
            "commerce": "B01",
            "documents": "D01",
            "news": "NL01",
            "crypto": "C01",
            "payments": "P01",
            "weather": "W01",
            "geo": "G01",
        }
        default_op = preferred.get(rid, skus[0]["id"])
        op_props.append(
            f"""\t\t{{
\t\t\tdisplayName: 'Operation',
\t\t\tname: 'operation',
\t\t\ttype: 'options',
\t\t\tnoDataExpression: true,
\t\t\tdisplayOptions: {{ show: {{ resource: ['{rid}'] }} }},
\t\t\toptions: [
{(',' + chr(10)).join(opts)}
\t\t\t],
\t\t\tdefault: '{default_op}',
\t\t}},"""
        )

    field_blocks = []
    ops_map_entries = []
    for sku in CATALOG["skus"]:
        rid, _ = RESOURCE_MAP[sku["id"]]
        sid = sku["id"]
        keys = [PARAM_NAME.get(f["key"], f["key"]) for f in (sku.get("required") or []) + (sku.get("optional") or [])]
        keys_js = json.dumps(keys)
        ops_map_entries.append(
            f"\t{sid}: {{ id: '{sid}', path: {ts_escape(sku['path'])}, method: 'POST', live_usdc: {ts_escape(str(sku['live_usdc']))}, label: {ts_escape(sku['label'])}, fields: {keys_js} as string[] }},"
        )
        for f in sku.get("required") or []:
            field_blocks.append(field_prop(sid, rid, f, True, cases))
        for f in sku.get("optional") or []:
            field_blocks.append(field_prop(sid, rid, f, False, cases))

    content = f"""import type {{
\tIDataObject,
\tIExecuteFunctions,
\tINodeExecutionData,
\tINodeType,
\tINodeTypeDescription,
}} from 'n8n-workflow';
import {{ NodeConnectionTypes, NodeOperationError }} from 'n8n-workflow';
import {{ agentMarketApiRequest, cleanBody, type SkuSpec }} from './GenericFunctions';

type SkuDef = SkuSpec & {{ fields: string[] }};

const SKUS: Record<string, SkuDef> = {{
{chr(10).join(ops_map_entries)}
}};

/**
 * AgentMarket commercial Community Node.
 * Auth: RapidAPI Hub key recommended. Direct am_ is not publicly available.
 * Hosts are fixed. No dynamic dropdowns that call paid AgentMarket endpoints.
 */
export class AgentMarket implements INodeType {{
\tdescription: INodeTypeDescription = {{
\t\tdisplayName: 'AgentMarket',
\t\tname: 'agentMarket',
\t\ticon: {{ light: 'file:agentmarket.temporary.svg', dark: 'file:agentmarket.temporary.dark.svg' }},
\t\tgroup: ['transform'],
\t\tversion: 1,
\t\tsubtitle: '={{{{ $parameter[\"operation\"] + \" · \" + $parameter[\"resource\"] }}}}',
\t\tdescription:
\t\t\t'Call AgentMarket commercial APIs. Recommended auth is a RapidAPI Hub key. Direct prepaid is not publicly available.',
\t\tdefaults: {{ name: 'AgentMarket' }},
\t\tusableAsTool: true,
\t\tinputs: [NodeConnectionTypes.Main],
\t\toutputs: [NodeConnectionTypes.Main],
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

\t\t\t\tconst body = cleanBody(raw, this.getNode(), i);
\t\t\t\tconst response = await agentMarketApiRequest.call(this, sku, body, i);
\t\t\t\treturnData.push({{
\t\t\t\t\tjson: {{
\t\t\t\t\t\t...(response as IDataObject),
\t\t\t\t\t\t_agentmarket: {{
\t\t\t\t\t\t\tsku: sku.id,
\t\t\t\t\t\t\tpath: sku.path,
\t\t\t\t\t\t\tlive_usdc: sku.live_usdc,
\t\t\t\t\t\t\tbilling_note:
\t\t\t\t\t\t\t\t'RapidAPI bills the subscriber on the Hub plan. Direct prepaid is not publicly available. Idempotency-Key prevents a double charge on retry.',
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
\t\t\t\tconst message = error instanceof Error ? error.message : String(error);
\t\t\t\tthrow new NodeOperationError(this.getNode(), message, {{ itemIndex: i }});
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
