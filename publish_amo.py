"""Validate AMO metadata and publish WorkBuddy for Firefox via web-ext.

Usage:
  python -I publish_amo.py --channel listed --dry-run
  python -I publish_amo.py --channel unlisted --dry-run
  WEB_EXT_API_KEY=... WEB_EXT_API_SECRET=... python -I publish_amo.py --channel listed
  WEB_EXT_API_KEY=... WEB_EXT_API_SECRET=... python -I publish_amo.py --channel unlisted
"""
import argparse
import json
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FALLBACK_WEB_EXT = Path(r"E:\zcode-data\codex-firefox-20261123\node_modules\web-ext\bin\web-ext.js")


def find_web_ext() -> list[str]:
    on_path = shutil.which("web-ext")
    if on_path:
        return [on_path]
    if FALLBACK_WEB_EXT.is_file():
        return [shutil.which("node") or "node", str(FALLBACK_WEB_EXT)]
    raise SystemExit("web-ext CLI not found on PATH or fallback node_modules")


def validate_metadata(meta_path: Path) -> dict:
    data = json.loads(meta_path.read_text(encoding="utf-8"))
    errors = []
    if not isinstance(data.get("categories"), dict) or not data["categories"].get("firefox"):
        errors.append("categories.firefox must be a non-empty list")
    for locale, value in data.get("name", {}).items():
        if len(value) > 50:
            errors.append(f"name.{locale} exceeds 50 chars ({len(value)})")
    for locale, value in data.get("summary", {}).items():
        if len(value) > 250:
            errors.append(f"summary.{locale} exceeds 250 chars ({len(value)})")
    if not data.get("version", {}).get("license"):
        errors.append("version.license is required")
    if errors:
        raise SystemExit(f"Invalid AMO metadata: {'; '.join(errors)}")
    return data


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", choices=["listed", "unlisted"], default="listed")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    manifest = json.loads((ROOT / "extension" / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    meta_path = ROOT / "amo-metadata.json"
    meta = validate_metadata(meta_path)
    web_ext_cmd = find_web_ext()

    issuer = os.environ.get("WEB_EXT_API_KEY") or os.environ.get("AMO_JWT_ISSUER")
    secret = os.environ.get("WEB_EXT_API_SECRET") or os.environ.get("AMO_JWT_SECRET")

    source_zip = ROOT / f"workbuddy-firefox-{version}-source.zip"
    github_xpi = ROOT / f"workbuddy-firefox-{version}-github.xpi"
    if not source_zip.is_file() or not github_xpi.is_file():
        subprocess.run(["python", "-I", str(ROOT / "build_release.py")], cwd=ROOT, check=True)

    if args.dry_run:
        print(json.dumps({
            "ok": True,
            "dryRun": True,
            "addon": "workbuddy-firefox",
            "version": version,
            "channel": args.channel,
            "slug": meta.get("slug"),
            "categories": meta.get("categories"),
            "locales": sorted(meta.get("summary", {}).keys()),
            "credentialsConfigured": bool(issuer and secret),
            "webExt": web_ext_cmd,
        }, indent=2, ensure_ascii=False))
        return

    if not issuer or not secret:
        raise SystemExit("Set WEB_EXT_API_KEY and WEB_EXT_API_SECRET (or AMO_JWT_ISSUER/AMO_JWT_SECRET) before publishing")

    if args.channel == "listed":
        out_dir = ROOT / "signed-listed"
        out_dir.mkdir(parents=True, exist_ok=True)
        run_env = {**os.environ, "WEB_EXT_API_KEY": issuer, "WEB_EXT_API_SECRET": secret}
        subprocess.run([
            *web_ext_cmd, "sign",
            "--source-dir", str(ROOT / "extension"),
            "--channel", "listed",
            "--amo-metadata", str(meta_path),
            "--upload-source-code", str(source_zip),
            "--artifacts-dir", str(out_dir),
            "--approval-timeout", "0",
            "--no-input",
            "--no-config-discovery",
        ], cwd=ROOT, env=run_env, check=True)
        print(json.dumps({"ok": True, "channel": "listed", "version": version, "artifactsDir": str(out_dir)}, indent=2))
        return

    out_dir = ROOT / "signed-unlisted"
    out_dir.mkdir(parents=True, exist_ok=True)
    run_env = {**os.environ, "WEB_EXT_API_KEY": issuer, "WEB_EXT_API_SECRET": secret}
    with tempfile.TemporaryDirectory(prefix="wb-unlisted-") as tmp:
        with zipfile.ZipFile(github_xpi) as zf:
            zf.extractall(tmp)
        before = set(p.name for p in out_dir.glob("*.xpi"))
        subprocess.run([
            *web_ext_cmd, "sign",
            "--source-dir", tmp,
            "--channel", "unlisted",
            "--upload-source-code", str(source_zip),
            "--artifacts-dir", str(out_dir),
            "--approval-timeout", "0",
            "--no-input",
            "--no-config-discovery",
        ], cwd=ROOT, env=run_env, check=True)
    created = [p for p in out_dir.glob("*.xpi") if p.name not in before]
    if created:
        target = out_dir / github_xpi.name
        if created[0] != target:
            shutil.copy2(created[0], target)
        subprocess.run(["python", "-I", str(ROOT / "build_release.py"), "--signed-xpi", str(target)], cwd=ROOT, check=True)
    print(json.dumps({"ok": True, "channel": "unlisted", "version": version, "artifactsDir": str(out_dir)}, indent=2))


if __name__ == "__main__":
    main()
