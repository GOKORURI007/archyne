"""Move named setup outputs out of the selected scope before a clean build."""

import argparse
from pathlib import Path
import shutil
import tempfile


SCOPES = {
    "requirements": (Path("docs/requirements"),),
    "architecture": (Path("docs/algorithms"),),
    "both": (Path("docs/requirements"), Path("docs/algorithms")),
}


def isolate(root, scope, files):
    """Preflight the complete list, then archive each file under its original path."""
    root = root.resolve(strict=True)
    for name in files:
        path = root / name
        if (name.is_absolute() or ".." in name.parts or name.suffix.lower() != ".md"
                or not any(name.is_relative_to(folder) for folder in SCOPES[scope])
                or not path.is_file() or path.resolve() != path):
            raise ValueError(f"Expected a regular Markdown file in the selected scope: {name}")
    if Path(tempfile.gettempdir()).resolve().is_relative_to(root):
        raise ValueError("Set the temporary directory outside the target repository")
    backup = Path(tempfile.mkdtemp(prefix="project-docs-before-setup-"))
    print(backup, flush=True)
    moved = []
    try:
        for name in dict.fromkeys(files):
            target = backup / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(root / name), str(target))
            moved.append(name)
    except BaseException:
        for name in reversed(moved):
            if not (root / name).exists():
                shutil.move(str(backup / name), str(root / name))
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("scope", choices=SCOPES)
    parser.add_argument("files", type=Path, nargs="+", help="confirmed generated files, relative to root")
    args = parser.parse_args()
    try:
        isolate(args.root, args.scope, args.files)
    except (ValueError, OSError) as exc:
        parser.exit(1, f"{exc}\n")
