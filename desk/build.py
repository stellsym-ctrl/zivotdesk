"""Build the portable web app and (on Apple silicon) its local macOS bundle."""
from pathlib import Path
import platform
import plistlib
import subprocess
import tempfile

src = Path(__file__).resolve().parent
out = src.parent / "output" / "zivot-desk"
out.mkdir(parents=True, exist_ok=True)
html = (src / "shell.html").read_text()
for marker, filename in [("STYLE", "style.css"), ("CORE", "engine.js"), ("CSV", "import.js"), ("APP", "app.js")]:
    html = html.replace(f"/* {marker} */", (src / filename).read_text())
(out / "Desk.html").write_text(html)
if platform.system() == "Darwin" and platform.machine() == "arm64":
    with tempfile.TemporaryDirectory() as tmp:
        bundle = Path(tmp) / "Zivot Desk.app"
        contents = bundle / "Contents"
        for directory in ["MacOS", "Resources"]:
            (contents / directory).mkdir(parents=True)
        (contents / "Resources" / "Desk.html").write_text(html)
        (contents / "Info.plist").write_bytes(plistlib.dumps(dict(
            CFBundleIdentifier="school.zivot.desk.preview", CFBundleName="ZÏVOT Desk",
            CFBundleExecutable="Desk", CFBundlePackageType="APPL", CFBundleVersion="1",
            CFBundleShortVersionString="0.1", LSMinimumSystemVersion="14.0",
            NSHighResolutionCapable=True)))
        subprocess.run(["xcrun", "swiftc", "-O", "-target", "arm64-apple-macos14",
                        "-module-cache-path", str(Path(tmp) / "swift-cache"),
                        str(src / "MacDesk.swift"), "-o", str(contents / "MacOS" / "Desk")], check=True)
        subprocess.run(["codesign", "--force", "--sign", "-", str(bundle)], check=True)
        subprocess.run(["codesign", "--verify", "--strict", str(bundle)], check=True)
        subprocess.run(["ditto", "-c", "-k", "--keepParent", str(bundle), str(out / "Zivot-Desk-Mac.zip")], check=True)

