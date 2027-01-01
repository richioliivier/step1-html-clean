#!/usr/bin/env python3
"""media_to_code.py - turn an IMAGE or VIDEO into a spec + working code, using a free vision model.

Usage:
  python3 media_to_code.py INPUT -o OUTPUT_DIR [--model opencode/mimo-v2.6-flash-free]

- IMAGE (.png/.jpg/...): used directly.
- VIDEO: frames are extracted with ffmpeg (1 fps, capped) and fed to the vision model.

It calls `opencode run` with a free vision-capable model, which reads the media
(via its read tool), writes a spec + code + a test, and runs the test.
Requires: opencode on PATH, ffmpeg (for video). Key/model are the free opencode tier.
"""
import argparse
import subprocess
import sys
from pathlib import Path

VIDEO_EXTS = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v", ".gif", ".ts"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tif", ".tiff"}


def extract_video_frames(src: Path, outdir: Path, max_frames: int = 8) -> list[Path]:
    frames = outdir / "frames"
    frames.mkdir(parents=True, exist_ok=True)
    # 1 fps, then trim to max_frames evenly if more
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src),
         "-vf", "fps=1", str(frames / "f_%04d.png")],
        check=True,
    )
    found = sorted(frames.glob("*.png"))
    if len(found) > max_frames:
        keep = max_frames
        step = len(found) / keep
        found = [found[int(i * step)] for i in range(keep)]
        # dedupe
        seen, uniq = set(), []
        for f in found:
            if f not in seen:
                seen.add(f); uniq.append(f)
        found = uniq
    return found


def run_opencode(prompt: str, model: str, cwd: Path, timeout: int = 600) -> str:
    cmd = ["opencode", "run", "--model", model, "--auto", prompt]
    try:
        r = subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True, timeout=timeout)
        return (r.stdout or "") + (("\n[stderr]\n" + r.stderr) if r.stderr else "")
    except subprocess.TimeoutExpired:
        return "[ERROR] opencode timed out"


def main() -> int:
    ap = argparse.ArgumentParser(description="Turn an image/video into a spec + code via a free vision model.")
    ap.add_argument("input", help="path to an image or video file")
    ap.add_argument("-o", "--outdir", required=True, help="output directory for spec/code")
    ap.add_argument("--model", default="opencode/mimo-v2.6-flash-free",
                    help="free vision-capable model id (default: mimo-v2.6-flash-free)")
    ap.add_argument("--task", default=None, help="extra instruction (e.g., 'build a todo app')")
    args = ap.parse_args()

    src = Path(args.input).expanduser()
    if not src.exists():
        print(f"[ERROR] input not found: {src}", file=sys.stderr)
        return 2
    outdir = Path(args.outdir).expanduser()
    outdir.mkdir(parents=True, exist_ok=True)

    ext = src.suffix.lower()
    if ext in VIDEO_EXTS:
        print(f"[media] video -> extracting frames: {src}")
        media = extract_video_frames(src, outdir)
    elif ext in IMAGE_EXTS:
        print(f"[media] image: {src}")
        media = [src]
    else:
        print(f"[ERROR] unsupported extension: {ext}", file=sys.stderr)
        return 2

    if not media:
        print("[ERROR] no media frames produced", file=sys.stderr)
        return 2

    media_note = "\n".join(f"- {p}" for p in media)
    task = args.task or "Implement what the media shows/requires."
    prompt = (
        "You are turning media into a buildable spec + code. "
        f"Task: {task}\n\n"
        "Read the media file(s) below with your read tool (they are images/frames):\n"
        f"{media_note}\n\n"
        "Understand the content (UI, screenshot, diagram, demo, or on-screen text). "
        "Produce: (1) a concise spec, (2) working code that implements it, "
        "(3) a short test, and RUN the test. Write files under the current directory. "
        "Show the code and the test output.\n"
    )

    print(f"[run] opencode model={args.model} media={len(media)} file(s)")
    out = run_opencode(prompt, args.model, outdir)
    (outdir / "result.txt").write_text(out)
    print(out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
