"""Build AMO Listed and GitHub Self-Hosted packages for WorkBuddy Firefox.

Usage:
  python -I build_release.py
  python -I build_release.py --signed-xpi path/to/signed-github.xpi
"""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXT_DIR = ROOT / "extension"
FIXED_DATE = (2026, 1, 1, 0, 0, 0)
LISTED_ID = "workbuddy-firefox@showhoo.dev"
GITHUB_ID = "workbuddy-firefox-github@showhoo.dev"
REPO = "showhoo/workbuddy_firefox"
UPDATE_URL = f"https://github.com/{REPO}/releases/latest/download/updates.json"


def deterministic_zip(entries: list[tuple[str, bytes]], out_path: Path) -> str:
    if out_path.exists():
        out_path.unlink()
    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel, data in sorted(entries, key=lambda item: item[0]):
            info = zipfile.ZipInfo(rel, date_time=FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            info.create_system = 3
            zf.writestr(info, data)
    with zipfile.ZipFile(out_path) as zf:
        bad = zf.testzip()
        if bad:
            raise RuntimeError(f"Corrupt zip member: {bad}")
    return hashlib.sha256(out_path.read_bytes()).hexdigest()


def write_updates_json(out_path: Path, *, addon_id: str, version: str, strict_min_version: str, xpi_path: Path) -> str:
    sha256 = hashlib.sha256(xpi_path.read_bytes()).hexdigest()
    payload = {
        "addons": {
            addon_id: {
                "updates": [
                    {
                        "version": version,
                        "update_link": f"https://github.com/{REPO}/releases/download/v{version}/{xpi_path.name}",
                        "update_hash": f"sha256:{sha256}",
                        "applications": {
                            "gecko": {
                                "strict_min_version": strict_min_version,
                            }
                        },
                    }
                ]
            }
        }
    }
    out_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return sha256


def read_xpi_manifest(xpi_path: Path) -> dict:
    with zipfile.ZipFile(xpi_path) as zf:
        return json.loads(zf.read("manifest.json").decode("utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--signed-xpi", type=Path, help="Refresh updates.json from a Mozilla-signed Unlisted XPI")
    args = parser.parse_args()

    if args.signed_xpi:
        signed_path = args.signed_xpi.resolve()
        manifest = read_xpi_manifest(signed_path)
        gecko = manifest.get("browser_specific_settings", {}).get("gecko", {})
        addon_id = gecko.get("id", GITHUB_ID)
        version = manifest["version"]
        strict_min = gecko.get("strict_min_version", "142.0")
        sha = write_updates_json(ROOT / "updates.json", addon_id=addon_id, version=version, strict_min_version=strict_min, xpi_path=signed_path)
        print(json.dumps({"ok": True, "mode": "signed-refresh", "updatesJson": str(ROOT / "updates.json"), "version": version, "sha256": sha}, indent=2))
        return

    base_manifest = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))
    version = base_manifest["version"]
    strict_min = base_manifest.get("browser_specific_settings", {}).get("gecko", {}).get("strict_min_version", "142.0")
    if base_manifest.get("browser_specific_settings", {}).get("gecko", {}).get("id") != LISTED_ID:
        raise RuntimeError(f"Expected listed gecko.id {LISTED_ID}")
    if "update_url" in base_manifest.get("browser_specific_settings", {}).get("gecko", {}):
        raise RuntimeError("Listed extension/manifest.json must not declare update_url")

    base_files = [
        (p.relative_to(EXT_DIR).as_posix(), p.read_bytes())
        for p in sorted(EXT_DIR.rglob("*"))
        if p.is_file()
        and p.name != "Thumbs.db"
        and not any(part.startswith(".") for part in p.relative_to(EXT_DIR).parts)
    ]

    listed_xpi = ROOT / f"workbuddy-firefox-{version}.xpi"
    listed_sha = deterministic_zip(base_files, listed_xpi)

    github_manifest = json.loads(json.dumps(base_manifest))
    github_manifest["browser_specific_settings"]["gecko"]["id"] = GITHUB_ID
    github_manifest["browser_specific_settings"]["gecko"]["update_url"] = UPDATE_URL
    github_bytes = (json.dumps(github_manifest, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    github_files = [
        ("manifest.json", github_bytes) if rel == "manifest.json" else (rel, data)
        for rel, data in base_files
    ]
    github_xpi = ROOT / f"workbuddy-firefox-{version}-github.xpi"
    github_sha = deterministic_zip(github_files, github_xpi)

    source_zip = ROOT / f"workbuddy-firefox-{version}-source.zip"
    source_entries = [(f"extension/{rel}", data) for rel, data in base_files]
    for extra in ("install-firefox-host.ps1", "build_release.py", "安装使用说明.md"):
        p = ROOT / extra
        if p.is_file():
            source_entries.append((extra, p.read_bytes()))
    source_sha = deterministic_zip(source_entries, source_zip)

    write_updates_json(
        ROOT / "updates.json",
        addon_id=GITHUB_ID,
        version=version,
        strict_min_version=strict_min,
        xpi_path=github_xpi,
    )

    print(json.dumps({
        "ok": True,
        "version": version,
        "listedXpi": {"path": str(listed_xpi), "size": listed_xpi.stat().st_size, "sha256": listed_sha},
        "githubXpi": {"path": str(github_xpi), "size": github_xpi.stat().st_size, "sha256": github_sha},
        "sourceZip": {"path": str(source_zip), "size": source_zip.stat().st_size, "sha256": source_sha},
        "updatesJson": str(ROOT / "updates.json"),
    }, indent=2))


if __name__ == "__main__":
    main()
