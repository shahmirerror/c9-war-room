"""Build a judge ZIP from a reviewed source tree and a fresh Next export."""

import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "app/web"
DIST = WEB / "out"
FILES = [
    "README.md",
    "LICENSE",
    "Makefile",
    "pyproject.toml",
    "uv.lock",
    "launch.py",
    ".gitignore",
    ".idea/codeStyles/Project.xml",
    ".idea/inspectionProfiles/Release.xml",
    "app/__init__.py",
    "app/web/next-env.d.ts",
    "app/web/next.config.mjs",
    "app/web/package.json",
    "app/web/package-lock.json",
    "app/web/tsconfig.json",
    "tools/package_release.py",
    "tools/baseline.py",
    "tools/score_study.py",
]
PATTERNS = [
    "pipeline/*.py",
    "app/api/*.py",
    "app/web/app/*.ts",
    "app/web/app/*.tsx",
    "app/web/app/*.svg",
    "app/web/app/*.css",
    "tests/*.py",
    "docs/*.md",
    "docs/*.html",
]
EXTENSIONS = {".txt", ".html", ".js", ".css", ".woff2", ".svg", ".woff"}


def assemble(target):
    if not (DIST / "index.html").is_file():
        raise SystemExit("Run make web before packaging.")
    entries = {}

    def add(name, source):
        if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise ValueError(f"Unsafe path: {name}")
        entries[name] = source.read_bytes()

    for filename in FILES:
        add(filename, ROOT / filename)
    for pattern in PATTERNS:
        for path in ROOT.glob(pattern):
            add(path.relative_to(ROOT).as_posix(), path)
    for path in DIST.rglob("*"):
        if path.is_file():
            if path.suffix not in EXTENSIONS or path.stat().st_size > 5_000_000:
                raise ValueError(f"Review unexpected build asset: {path}")
            add(path.relative_to(ROOT).as_posix(), path)

    modules = WEB / "node_modules"
    packages = json.loads((WEB / "package.json").read_text())["dependencies"]
    for package in [
        *packages,
        "scheduler",
        "styled-jsx",
        "@swc/helpers",
    ]:
        root = modules / package
        license_path = next(p for p in root.iterdir() if p.stem.lower() == "license")
        add("notices/" + package.replace("/", "-") + ".txt", license_path)
    for path in (modules / "next/dist/compiled").glob("*/LICENSE*"):
        if path.is_file():
            add("notices/next/" + path.parent.name + "-" + path.name + ".txt", path)

    from tools.baseline import worksheet

    for case in ("harbor", "summit"):
        entries[f"docs/{case}.tsv"] = worksheet(case).encode()
    entries["SHA256SUMS.txt"] = "".join(
        f"{hashlib.sha256(data).hexdigest()}  {name}\n"
        for name, data in sorted(entries.items())
    ).encode()
    with ZipFile(target, "x", compression=ZIP_DEFLATED, compresslevel=9) as bundle:
        for name, data in sorted(entries.items()):
            bundle.writestr("C9-War-Room/" + name, data)
    print(
        f"{len(entries)} entries. SHA-256 {hashlib.sha256(target.read_bytes()).hexdigest()}"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    assemble(parser.parse_args().output)
