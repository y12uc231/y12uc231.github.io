#!/usr/bin/env python3
"""Build public ATT&CK 20.2 and ATLAS 2026.12 indexes from four local snapshots.

Requires Python 3.9+ and PyYAML. Run with --snapshots DIR --out frameworks.json.
No downloads. The SNAPSHOTS constant below pins file names, public URLs and SHA-256 values.
ATLAS uses MITRE's versioned website routes as defined in the public atlas-website
src/router/index.ts and src/assets/dataHelpers.js. Its single-page app can return
the app shell with HTTP status 404 for a deep link. The corresponding static data
is also at https://atlas.mitre.org/atlas-data/dist/v6/ATLAS-2026.12.yaml.
"""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

import yaml

ATTACK_VERSION = "20.2"
ATLAS_VERSION = "2026.12"
ATTACK_BASE = "https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master"
SNAPSHOTS = {
    "enterprise.json": (
        f"{ATTACK_BASE}/enterprise-attack/enterprise-attack-20.2.json",
        "3c1241303e9bac247574e1754c37cb0c21358b322fa95e6475c454c279b0a577",
    ),
    "mobile.json": (
        f"{ATTACK_BASE}/mobile-attack/mobile-attack-20.2.json",
        "1b080278cec6e4bbff99dd033df55aac3103bbcda1cb3ffe34277178c9c73288",
    ),
    "ics.json": (
        f"{ATTACK_BASE}/ics-attack/ics-attack-20.2.json",
        "df02e5c9dc2f0396e99d0db2328154f35e63ebb61f4b95d5accd34a51196c6ef",
    ),
    "atlasv": (
        "https://raw.githubusercontent.com/mitre-atlas/atlas-data/main/dist/v6/ATLAS-2026.12.yaml",
        "bfb8d17d7f9759a56e72cb036815c3d9d167e30d7f49c1165ca8ef1580e7ffe8",
    ),
}
# Domain totals after deprecation filtering and deduplication of direct links.
# Values are technique count, tactic links, mitigation links and case links.
EXPECTED = {
    "enterprise": (706, 881, 1477, 1264),
    "mobile": (125, 145, 167, 44),
    "ics": (104, 123, 424, 102),
    "atlas": (240, 268, 540, 757),
}
LOOKUPS = ("tactics", "controls", "cases")
ATTACK_ROUTES = {
    "attack-pattern": ("techniques", r"T[0-9]{4}(?:\.[0-9]{3})?"),
    "x-mitre-tactic": ("tactics", r"TA[0-9]{4}"),
    "campaign": ("campaigns", r"C[0-9]{4}"),
    "course-of-action": ("mitigations", r"M[0-9]{4}"),
}
ATLAS_ROUTES = {
    "techniques": ("techniques", r"AML\.T[0-9]{4}(?:\.[0-9]{3})?"),
    "tactics": ("tactics", r"AML\.TA[0-9]{4}"),
    "case-studies": ("studies", r"AML\.CS[0-9]{4}"),
    "mitigations": ("mitigations", r"AML\.M[0-9]{4}"),
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def read_pinned(folder, filename):
    url, expected = SNAPSHOTS[filename]
    raw = (folder / filename).read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    check(digest == expected, f"SHA-256 mismatch for {filename}: {digest}. Expected {expected} for {url}")
    return raw


def add_metadata(index, code, obj, url, case_type=None):
    name = obj["name"]
    check(isinstance(name, str) and name.strip() and not re.search(r"[\x00-\x1f<>]", name),
          f"Invalid title for {code}")
    data = {"name": name, "url": url}
    if case_type is not None:
        data["type"] = case_type
    # Shared ATT&CK campaigns and controls can occur in multiple STIX bundles.
    check(index.setdefault(code, data) == data, f"Conflicting metadata for {code}")


def add_technique(result, domain, code, obj, url, maturity=""):
    check(code not in result["rows"], f"Duplicate technique ID {code}")
    temp = {}
    add_metadata(temp, code, obj, url)
    result["rows"][code] = {
        "domain": domain, "id": code, **temp[code],
        "tactics": set(), "controls": set(), "cases": set(), "maturity": maturity,
    }


def load_attack(folder, domain, result):
    bundle = json.loads(read_pinned(folder, f"{domain}.json"))
    active = {}
    for obj in bundle["objects"]:
        if obj.get("revoked") or obj.get("x_mitre_deprecated"):
            continue
        check(obj["id"] not in active, f"Duplicate STIX ID in {domain}")
        active[obj["id"]] = obj
    versions = [o["x_mitre_version"] for o in active.values() if o["type"] == "x-mitre-collection"]
    check(versions == [ATTACK_VERSION], f"Unexpected version in {domain}")
    ids, phases = {}, {}
    for ref, obj in active.items():
        kind = obj["type"]
        if kind not in ATTACK_ROUTES:
            continue
        external = obj["external_references"][0]
        code = external["external_id"]
        route, pattern = ATTACK_ROUTES[kind]
        check(external["source_name"] == "mitre-attack" and re.fullmatch(pattern, code),
              f"Unexpected ATT&CK identifier {code}")
        url = external["url"].rstrip("/") + "/"
        check(url == f"https://attack.mitre.org/{route}/{code.replace('.', '/')}/",
              f"Unexpected ATT&CK link for {code}")
        ids[ref] = code
        if kind == "attack-pattern":
            add_technique(result, domain, code, obj, url)
        elif kind == "x-mitre-tactic":
            phase = obj["x_mitre_shortname"]
            check(phase not in phases, f"Duplicate phase in {domain}: {phase}")
            phases[phase] = code
            add_metadata(result["tactics"], code, obj, url)
        elif kind == "campaign":
            add_metadata(result["cases"], code, obj, url, "Campaign")
        elif kind == "course-of-action":
            add_metadata(result["controls"], code, obj, url)
    check(len(ids) == len(set(ids.values())), f"Duplicate ATT&CK ID in {domain}")
    for obj in active.values():
        if obj["type"] == "attack-pattern":
            row = result["rows"][ids[obj["id"]]]
            row["tactics"].update(phases[k["phase_name"]] for k in obj["kill_chain_phases"])
        elif obj["type"] == "relationship":
            # Only explicit relationships within this bundle. Never walk through
            # a group, software record, parent technique or an inactive object.
            source = active.get(obj["source_ref"])
            target = active.get(obj["target_ref"])
            if not source or not target or target["type"] != "attack-pattern":
                continue
            key = (obj["relationship_type"], source["type"])
            field = {("uses", "campaign"): "cases", ("mitigates", "course-of-action"): "controls"}.get(key)
            if field:
                row = result["rows"][ids[target["id"]]]
                row[field].add(ids[source["id"]])


def load_atlas(folder, result):
    raw = read_pinned(folder, "atlasv")
    data = yaml.load(raw, Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader))
    check(data["collection"]["version"] == ATLAS_VERSION, "Unexpected ATLAS release")
    for kind, (route, pattern) in ATLAS_ROUTES.items():
        for code, obj in data[kind].items():
            check(obj["id"] == code and re.fullmatch(pattern, code), f"Unexpected ATLAS identifier {code}")
            url = f"https://atlas.mitre.org/v/{ATLAS_VERSION}/{route}/{code}"
            if kind == "techniques":
                add_technique(result, "atlas", code, obj, url, obj["maturity"])
            elif kind == "case-studies":
                add_metadata(result["cases"], code, obj, url, obj["type"])
            else:
                field = "controls" if kind == "mitigations" else "tactics"
                add_metadata(result[field], code, obj, url)
    # Each study counts once per technique even if multiple steps cite it.
    for source, relations in data["relationships"].items():
        for rel, field in (("achieves", "tactics"), ("mitigates", "controls"), ("employs", "cases")):
            for edge in relations.get(rel, []):
                check(edge["source"] == source and edge["relationship-type"] == rel,
                      f"Invalid ATLAS relationship on {source}")
                target = edge["target"]
                technique, linked = (source, target) if rel == "achieves" else (target, source)
                check(technique in data["techniques"] and linked in result[field] and linked.startswith("AML."),
                      f"Invalid ATLAS endpoints for {source} and {target}")
                result["rows"][technique][field].add(linked)


def build(folder):
    result = {key: {} for key in ("rows", *LOOKUPS)}
    for domain in ("enterprise", "mobile", "ics"):
        load_attack(folder, domain, result)
    load_atlas(folder, result)
    all_ids = [code for index in result.values() for code in index]
    check(len(all_ids) == len(set(all_ids)), "Identifier collision across object types")
    rows = sorted(result["rows"].values(), key=lambda row: (list(EXPECTED).index(row["domain"]), row["id"]))
    for row in rows:
        check(row["tactics"], f"Missing tactic for {row['id']}")
        for key in LOOKUPS:
            check(row[key].issubset(result[key]), f"Unresolved {key} for {row['id']}")
            row[key] = sorted(row[key])
    result["rows"] = rows
    for key in LOOKUPS:
        used = {identifier for row in rows for identifier in row[key]}
        result[key] = {code: result[key][code] for code in sorted(used)}
    for domain, expected in EXPECTED.items():
        subset = [row for row in rows if row["domain"] == domain]
        counts = (len(subset), *(sum(len(row[key]) for row in subset) for key in LOOKUPS))
        check(counts == expected, f"Unexpected totals for {domain}: {counts}")
    check(tuple(len(result[key]) for key in LOOKUPS) == (56, 152, 148), "Lookup count mismatch")
    check(Counter(row["maturity"] for row in rows) ==
          {"": 935, "Realized": 126, "Demonstrated": 84, "Feasible": 30}, "Maturity count mismatch")
    check(Counter(c["type"] for c in result["cases"].values()) ==
          {"Campaign": 63, "Exercise": 50, "Incident": 29, "Research": 6}, "Case type count mismatch")
    return result


def main():
    parser = argparse.ArgumentParser(description="Build a public index from pinned MITRE snapshots.")
    parser.add_argument("--snapshots", required=True, type=Path, help="Folder containing the four files")
    parser.add_argument("--out", required=True, type=Path, help="JSON file to create or replace")
    args = parser.parse_args()
    if args.out.resolve() in {(args.snapshots / filename).resolve() for filename in SNAPSHOTS}:
        parser.error("Output must be separate from the snapshots")
    result = build(args.snapshots)
    args.out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(", ".join(f"{len(values)} {key}" for key, values in result.items()))


if __name__ == "__main__":
    main()
