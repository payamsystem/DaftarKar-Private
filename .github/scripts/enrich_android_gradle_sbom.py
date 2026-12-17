#!/usr/bin/env python3
"""Enrich the Android Gradle CycloneDX SBOM from cached upstream Maven POM metadata.

Only SPDX identifiers mapped from explicit POM license names/URLs are emitted as SPDX IDs.
Unknown license declarations are preserved verbatim in CycloneDX and marked for manual review.
No license is inferred from publisher or artifact name.
"""
import csv
import json
import re
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path

sbom_path = Path("android-gradle-sbom.cdx.json")
cache = Path.home() / ".gradle/caches/modules-2/files-2.1"
bom = json.loads(sbom_path.read_text(encoding="utf-8"))

def spdx_id(name, url):
    n = re.sub(r"\s+", " ", (name or "").strip().lower())
    u = (url or "").strip().lower()
    if "apache.org/licenses/license-2.0" in u or ("apache" in n and "2.0" in n):
        return "Apache-2.0"
    if "opensource.org/licenses/mit" in u or n in {"mit", "mit license", "the mit license"}:
        return "MIT"
    if "opensource.org/licenses/bsd-3-clause" in u or ("bsd" in n and "3-clause" in n):
        return "BSD-3-Clause"
    if "opensource.org/licenses/bsd-2-clause" in u or ("bsd" in n and "2-clause" in n):
        return "BSD-2-Clause"
    if "eclipse.org/legal/epl-2.0" in u or ("eclipse public license" in n and "2.0" in n) or n == "epl 2.0":
        return "EPL-2.0"
    if "eclipse.org/legal/epl-1.0" in u or ("eclipse public license" in n and ("1.0" in n or "v1" in n)) or n == "epl 1.0":
        return "EPL-1.0"
    if "mozilla.org/mpl/2.0" in u or "mozilla public license" in n and "2.0" in n:
        return "MPL-2.0"
    if "opensource.org/licenses/isc" in u or n in {"isc", "isc license"}:
        return "ISC"
    if "gnu.org/licenses/lgpl-2.1" in u or ("lesser general public license" in n and "2.1" in n):
        return "LGPL-2.1-only"
    if "gnu.org/licenses/gpl-2.0" in u or ("gnu general public license" in n and "2" in n):
        return "GPL-2.0-only"
    if "gnu.org/licenses/gpl-3.0" in u or ("gnu general public license" in n and "3" in n):
        return "GPL-3.0-only"
    if "public domain" in n or "unlicense" in n:
        return "Unlicense"
    return None

def local_pom(group, artifact, version):
    base = cache / group / artifact / version
    if not base.exists():
        return None
    found = list(base.glob("**/*.pom"))
    return found[0] if found else None

def pom_licenses(pom):
    if not pom:
        return []
    try:
        root = ET.parse(pom).getroot()
    except (ET.ParseError, OSError):
        return []
    out = []
    for node in root.findall(".//{*}licenses/{*}license"):
        name = (node.findtext("{*}name") or "").strip()
        url = (node.findtext("{*}url") or "").strip()
        if name or url:
            out.append({"name": name, "url": url})
    return out

rows = []
for component in bom.get("components", []):
    purl = component.get("purl", "")
    match = re.match(r"^pkg:maven/([^/]+)/([^@]+)@([^?]+)", purl)
    if not match:
        rows.append({
            "group": "", "artifact": component.get("name", ""),
            "version": component.get("version", ""), "purl": purl,
            "license_name": "", "license_url": "", "spdx_id": "",
            "evidence": "not-maven-or-no-purl", "pom_path": ""
        })
        continue
    group, artifact, version = [urllib.parse.unquote(x) for x in match.groups()]
    pom = local_pom(group, artifact, version)
    declared = pom_licenses(pom)
    evidence = "pom-no-license-declaration" if pom else "pom-not-found-in-gradle-cache"
    if declared:
        evidence = "pom-license-metadata"
        cyclonedx = []
        for item in declared:
            sid = spdx_id(item["name"], item["url"])
            lic = {"id": sid} if sid else {"name": item["name"] or "Unidentified license"}
            if item["url"]:
                lic["url"] = item["url"]
            cyclonedx.append({"license": lic})
            rows.append({
                "group": group, "artifact": artifact, "version": version,
                "purl": purl, "license_name": item["name"],
                "license_url": item["url"], "spdx_id": sid or "",
                "evidence": "pom-license-metadata" if sid else "pom-declared-needs-spdx-review",
                "pom_path": str(pom)
            })
        if not component.get("licenses"):
            component["licenses"] = cyclonedx
        component.setdefault("properties", []).append({
            "name": "daftarkar:license:evidence",
            "value": "Maven POM cached by Gradle; see android-gradle-license-inventory.csv"
        })
    else:
        rows.append({
            "group": group, "artifact": artifact, "version": version,
            "purl": purl, "license_name": "", "license_url": "",
            "spdx_id": "", "evidence": evidence,
            "pom_path": str(pom) if pom else ""
        })

with sbom_path.open("w", encoding="utf-8") as f:
    json.dump(bom, f, ensure_ascii=False, indent=2)
    f.write("\n")

fields = ["group", "artifact", "version", "purl", "license_name", "license_url", "spdx_id", "evidence", "pom_path"]
with Path("android-gradle-license-inventory.csv").open("w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=fields)
    writer.writeheader()
    writer.writerows(rows)

counts = {}
for row in rows:
    counts[row["evidence"]] = counts.get(row["evidence"], 0) + 1
summary = [
    f"SBOM components: {len(bom.get('components', []))}",
    f"License evidence rows: {len(rows)}",
    *[f"{key}: {value}" for key, value in sorted(counts.items())],
    "SPDX IDs are assigned only when the cached upstream POM declaration maps to a recognized SPDX identifier.",
    "Unknown or absent POM declarations remain unresolved; no license is inferred from publisher or artifact name."
]
Path("android-gradle-license-summary.txt").write_text("\n".join(summary) + "\n", encoding="utf-8")
print("\n".join(summary))
