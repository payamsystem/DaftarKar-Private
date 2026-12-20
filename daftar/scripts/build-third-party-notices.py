#!/usr/bin/env python3
"""Build an evidence-based third-party notice bundle for npm production and Cargo.

This tool copies only license/notice files found beside the exact locked package
source. It never synthesizes license text from SPDX metadata. Missing evidence is
recorded in the manifest and summary; this artifact is an audit aid, not legal
approval or a complete release bundle (Android Gradle is explicitly out of scope).
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "third-party-notice-bundle"
CANDIDATES = re.compile(r"^(licen[cs]e|copying|notice|patents)([-_.].*)?$", re.I)


def license_files(directory: Path) -> list[Path]:
    if not directory.is_dir():
        return []
    found = []
    for item in directory.iterdir():
        if item.is_file() and CANDIDATES.match(item.name):
            found.append(item)
    return sorted(found, key=lambda p: p.name.lower())


def safe_name(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9._+-]+", "_", value).strip("._") or "unknown"


def copy_record(kind: str, name: str, version: str, license_expr: str | None,
                source: Path | None, relative: str) -> dict:
    files = license_files(source) if source else []
    destination = OUT / kind / safe_name(f"{name}@{version}")
    copied = []
    for index, file in enumerate(files, 1):
        destination.mkdir(parents=True, exist_ok=True)
        target = destination / file.name
        if target.exists():
            target = destination / f"{index}-{file.name}"
        shutil.copy2(file, target)
        copied.append(target.relative_to(OUT).as_posix())
    return {
        "ecosystem": kind,
        "name": name,
        "version": version,
        "declared_license": license_expr or None,
        "source_path": relative,
        "license_files": copied,
        "evidence_status": "license-files-found" if copied else "missing-license-files",
    }


def main() -> int:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)

    lock_path = ROOT / "daftar/package-lock.json"
    lock = json.loads(lock_path.read_text(encoding="utf-8"))
    npm_records = []
    for package_path, info in sorted(lock.get("packages", {}).items()):
        if not package_path or not package_path.startswith("node_modules/"):
            continue
        if info.get("dev") is True:
            continue
        package_dir = ROOT / "daftar" / package_path
        package_json = package_dir / "package.json"
        if package_json.exists():
            try:
                metadata = json.loads(package_json.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                metadata = {}
        else:
            metadata = {}
        name = metadata.get("name") or package_path.removeprefix("node_modules/")
        version = str(info.get("version") or metadata.get("version") or "unknown")
        npm_records.append(copy_record(
            "npm-production", name, version,
            info.get("license") or metadata.get("license"),
            package_dir if package_dir.exists() else None,
            package_path,
        ))

    cargo = subprocess.run(
        ["cargo", "metadata", "--locked", "--all-features", "--format-version", "1"],
        cwd=ROOT / "daftar/src-tauri", check=True, capture_output=True, text=True,
    )
    cargo_data = json.loads(cargo.stdout)
    cargo_records = []
    root_manifest = (ROOT / "daftar/src-tauri/Cargo.toml").resolve()
    for package in sorted(cargo_data.get("packages", []), key=lambda p: (p["name"], p["version"])):
        manifest = Path(package["manifest_path"]).resolve()
        if manifest == root_manifest:
            continue
        cargo_records.append(copy_record(
            "rust", package["name"], package["version"], package.get("license"),
            manifest.parent, str(manifest.parent),
        ))

    records = npm_records + cargo_records
    manifest = {
        "schema_version": 1,
        "repository": "payamsystem/DaftarKar-Private",
        "scope": {
            "included": ["npm production dependencies from package-lock.json",
                         "Cargo packages returned by cargo metadata --all-features"],
            "excluded": ["npm development-only dependencies",
                         "Android Gradle/Maven dependencies",
                         "GitHub Actions and build-host tools"],
            "limitations": [
                "Only license/notice files physically present at the locked package root are copied.",
                "Nested license files, generated assets, bundled fonts, and platform-specific binary notices may require manual review.",
                "Declared SPDX expressions are metadata, not proof that the copied files satisfy every obligation.",
                "This output is not legal approval and must not be presented as a complete release notice bundle."
            ]
        },
        "summary": {
            "npm_production_packages": len(npm_records),
            "cargo_packages": len(cargo_records),
            "packages_with_license_files": sum(bool(r["license_files"]) for r in records),
            "packages_missing_license_files": sum(not r["license_files"] for r in records),
        },
        "packages": records,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    missing = [r for r in records if not r["license_files"]]
    summary = [
        "# Third-party notice bundle — audit artifact",
        "",
        "This is an evidence collection, not a legally approved or complete release bundle.",
        "Android Gradle/Maven, GitHub Actions, build tools, nested license files and generated assets are outside this run.",
        "",
        f"- npm production packages: {len(npm_records)}",
        f"- Cargo packages: {len(cargo_records)}",
        f"- Packages with root license/notice files copied: {len(records) - len(missing)}",
        f"- Packages without root license/notice files: {len(missing)}",
        "",
        "Missing root-level license/notice evidence:",
    ]
    summary.extend([f"- {r['ecosystem']}: {r['name']}@{r['version']} (declared: {r['declared_license'] or 'not declared'})" for r in missing] or ["- None"])
    (OUT / "SUMMARY.md").write_text("\n".join(summary) + "\n", encoding="utf-8")
    print("\n".join(summary))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
