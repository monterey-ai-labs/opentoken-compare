"""Check or rebuild the five portable tools from local Git objects."""
import argparse
import hashlib
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "opentoken-offline.zip"
COMPARE = ("opentoken-compare", "0a791ecd36328c246dbed29591ef5f91e7966736")
USAGE = ("opentoken-usage", "e5e573105eb9d223e2bb6bfa6c8c0a1dc6e714e6")
STACK = ("opentoken-stack", "f326dcfcc748cf4626a9b39f841249db6282cd17")
FILES = {
    "Compare": (COMPARE, "demo.html"),
    "Pair": (COMPARE, "pair.html"),
    "Usage": (USAGE, "public/check.html"),
    "Year": (USAGE, "public/year.html"),
    "Dependencies": (STACK, "public/stack.html"),
}


def read(project, filename):
    name, revision = project
    path = ROOT.parent if project == COMPARE else ROOT.parents[1] / name
    return subprocess.check_output(
        ["git", "-C", str(path), "cat-file", "blob", revision + ":" + filename]
    )


def sources():
    files = {
        f"OpenToken Offline/OpenToken {name}.html": read(project, path)
        for name, (project, path) in FILES.items()
    }
    license_text = read(COMPARE, "LICENSE")
    if any(read(project, "LICENSE") != license_text for project in (USAGE, STACK)):
        raise ValueError("The source projects need separate licenses")
    files["OpenToken Offline/LICENSE"] = license_text
    return files


def check(path, expected):
    # Compare inside the archive, without extracting or executing anything.
    with ZipFile(path) as archive:
        if archive.namelist() != list(expected):
            raise ValueError("Unexpected, duplicate or missing files")
        for item in archive.infolist():
            data = expected[item.filename]
            if (item.external_attr >> 16 != 0o100644 or item.file_size != len(data)
                    or archive.read(item) != data):
                raise ValueError("Changed file: " + item.filename)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true", help="replace the bundled zip")
    args = parser.parse_args()
    expected = sources()
    if args.build:
        with ZipFile(OUT, "w") as archive:
            for name, data in expected.items():
                item = ZipInfo(name, (2026, 12, 26, 0, 0, 0))
                item.create_system = 3
                item.external_attr = 0o100644 << 16
                archive.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    check(OUT, expected)
    print("Five HTML files and the license match their pinned sources.")
    print(hashlib.sha256(OUT.read_bytes()).hexdigest(), OUT.name)
