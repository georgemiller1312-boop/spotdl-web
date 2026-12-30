"""Find .m3u entries that no longer point at a file, and repair them."""
import os
from pathlib import Path

AUDIO = {".mp3", ".m4a", ".flac", ".ogg", ".opus", ".wav"}


def _read(path: Path):
    raw = path.read_bytes()
    try:
        return raw.decode("utf-8"), "utf-8"
    except UnicodeDecodeError:
        return raw.decode("latin-1"), "latin-1"


def scan(root: str):
    base = Path(root).resolve()
    files = [p for p in base.rglob("*") if p.is_file()]
    by_name = {}
    for p in sorted(files):
        if p.suffix.lower() in AUDIO:
            by_name.setdefault(p.name.lower(), []).append(p)

    newest = sorted(
        (p for ps in by_name.values() for p in ps), key=lambda p: p.stat().st_mtime, reverse=True
    )
    results = []
    for playlist in sorted(files):
        if playlist.suffix.lower() not in (".m3u", ".m3u8"):
            continue
        if not playlist.resolve().is_relative_to(base):
            continue
        text, encoding = _read(playlist)
        new_lines, changes, missing, listed = [], 0, [], set()
        for line in text.splitlines(keepends=True):
            entry = line.strip().lstrip("\ufeff")
            if entry and not entry.startswith("#") and "://" not in entry:
                target = Path(entry.replace("\\", "/"))
                ok = not target.is_absolute() and "\\" not in entry and (playlist.parent / target).is_file()
                if not ok:
                    matches = by_name.get(target.name.lower(), [])
                    # Only change it when there's exactly one candidate
                    if len(matches) == 1:
                        fixed = Path(os.path.relpath(matches[0], playlist.parent)).as_posix()
                        line = line.replace(entry, fixed)
                        changes += 1
                    else:
                        missing.append(entry)
                listed.add(os.path.normpath(playlist.parent / line.strip().lstrip("\ufeff")))
            new_lines.append(line)
        results.append({
            "file": playlist.relative_to(base).as_posix(),
            "original": text,
            "updated": "".join(new_lines),
            "changes": changes,
            "missing": missing,
            "encoding": encoding,
            # Songs not in this playlist yet, newest first
            "available": [
                Path(os.path.relpath(p, playlist.parent)).as_posix()
                for p in newest
                if os.path.normpath(p) not in listed
            ],
        })
    return results


def add_lyrics(root: str, file: str, offset: int = 0, search=None, limit: int = 5):
    """Save .lrc files for a few songs of one playlist, starting at offset."""
    if search is None:
        from syncedlyrics import search
    base = Path(root).resolve()
    playlist = (base / file).resolve()
    if not playlist.is_relative_to(base) or playlist.suffix.lower() not in (".m3u", ".m3u8") or not playlist.is_file():
        raise ValueError("Unknown playlist.")
    songs = []
    for line in _read(playlist)[0].splitlines():
        entry = line.strip().lstrip("\ufeff")
        if entry and not entry.startswith("#") and "://" not in entry:
            song = (playlist.parent / entry).resolve()
            if song.is_relative_to(base) and song.suffix.lower() in AUDIO and song.is_file():
                songs.append(song)
    result = {"added": 0, "existing": 0, "missing": 0, "total": len(songs)}
    for song in songs[offset:offset + limit]:
        lrc = song.with_suffix(".lrc")
        if lrc.exists():
            result["existing"] += 1
            continue
        try:
            text = search(song.stem, synced_only=True)
            if text:
                lrc.write_text(text, encoding="utf-8")
        except Exception:  # noqa: BLE001 - one bad song never stops the rest
            text = None
        result["added" if text else "missing"] += 1
    result["next"] = offset + limit if offset + limit < len(songs) else None
    return result


def apply(root: str, approved: dict):
    """approved maps file -> {original: text previewed, add: [songs to append]}."""
    amended = []
    for item in scan(root):
        choice = approved.get(item["file"])
        if not choice or choice.get("original") != item["original"]:
            continue
        add = [s for s in choice.get("add", []) if s in item["available"]]
        if not add and not item["changes"]:
            continue
        text = item["updated"]
        newline = "\r\n" if "\r\n" in text else "\n"
        if add and text and not text.endswith(("\n", "\r")):
            text += newline
        text += "".join(song + newline for song in add)
        path = Path(root).resolve() / item["file"]
        # Back up the version from just before this change
        path.with_name(path.name + ".bak").write_bytes(path.read_bytes())
        encoding = item["encoding"]
        try:
            data = text.encode(encoding)
        except UnicodeEncodeError:
            data = text.encode("utf-8")
        path.write_bytes(data)
        amended.append(item["file"])
    return amended
