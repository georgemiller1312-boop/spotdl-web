import { useEffect, useState } from "react";
import { scanPlaylists, amendPlaylists, addLyrics } from "../api.js";

const btn = "rounded-clay-sm bg-clay-surface px-4 py-2 text-sm shadow-clay-raised-sm disabled:opacity-50";

function Preview({ title, text, other, colour }) {
  const others = new Set(other.split("\n"));
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs text-clay-soft">{title}</p>
      <pre className="max-h-56 overflow-auto rounded-clay-sm bg-clay-bg p-3 text-xs shadow-clay-pressed-sm">
        {text.split("\n").map((line, i) => (
          <div key={i} className={others.has(line) ? "" : colour}>{line || " "}</div>
        ))}
      </pre>
    </div>
  );
}

export default function M3uScanner({ destination, refresh }) {
  const [items, setItems] = useState(null);
  const [picked, setPicked] = useState({}); // file -> songs to add
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    const data = await scanPlaylists(destination);
    setItems(data);
    setPicked({});
    return data;
  }

  const scan = () =>
    run(async () => {
      const data = await load();
      if (!data.length) setMessage("No .m3u files found.");
    });

  // After a download finishes, offer to add the new songs
  useEffect(() => {
    if (refresh > 0)
      run(async () => {
        if ((await load()).length) setMessage("Add your new songs to an existing playlist? Newest are listed first.");
      });
  }, [refresh]);

  function toggle(file, song) {
    setPicked((p) => {
      const songs = p[file] || [];
      return { ...p, [file]: songs.includes(song) ? songs.filter((s) => s !== song) : [...songs, song] };
    });
  }

  const after = (item) => {
    const add = picked[item.file] || [];
    if (!add.length) return item.updated;
    const gap = item.updated && !item.updated.endsWith("\n") ? "\n" : "";
    return item.updated + gap + add.join("\n") + "\n";
  };
  const chosen = items?.filter((i) => picked[i.file]?.length) || [];

  const amend = () => {
    const files = Object.fromEntries(
      chosen.map((i) => [i.file, { original: i.original, add: picked[i.file] }])
    );
    run(async () => {
      const { amended } = await amendPlaylists(destination, files);
      await load();
      setMessage(`Amended ${amended.length} file(s). Originals saved as .bak.`);
    });
  };

  const lyrics = (file) =>
    run(async () => {
      const sum = { added: 0, existing: 0, missing: 0 };
      let offset = 0;
      while (offset !== null) {
        const r = await addLyrics(destination, file, offset);
        for (const k in sum) sum[k] += r[k];
        offset = r.next;
        setMessage(`${file}: ${sum.added} lyrics added, ${sum.existing} already had them, ${sum.missing} not found (of ${r.total} songs)${offset !== null ? "…" : "."}`);
      }
    });

  return (
    <section className="flex flex-col gap-3 rounded-clay-sm bg-clay-surface p-4 shadow-clay-raised">
      <div className="flex gap-3">
        <button type="button" className={btn} onClick={scan} disabled={busy}>
          {busy ? "Working…" : "Scan existing playlists"}
        </button>
        {items && (
          <button type="button" className={btn} onClick={() => { setItems(null); setMessage(""); }}>
            Close
          </button>
        )}
      </div>

      {items?.length > 0 && (
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search songs to add"
          className="rounded-clay-sm bg-clay-bg px-3 py-2 text-sm shadow-clay-pressed-sm"
        />
      )}

      {items?.map((item) => (
        <details key={item.file} className="flex flex-col gap-2">
          <summary className="cursor-pointer break-all text-sm">
            {item.file}
            {picked[item.file]?.length > 0 && ` (+${picked[item.file].length})`}
          </summary>
          <button type="button" className={`${btn} my-2`} onClick={() => lyrics(item.file)} disabled={busy}>
            Add lyrics to this playlist
          </button>
          <div className="my-2 max-h-40 overflow-auto">
            {item.available
              .filter((song) => song.toLowerCase().includes(filter.toLowerCase()))
              .slice(0, 50)
              .map((song) => (
                <label key={song} className="flex items-center gap-2 py-0.5 text-xs">
                  <input
                    type="checkbox"
                    checked={picked[item.file]?.includes(song) || false}
                    onChange={() => toggle(item.file, song)}
                  />
                  <span className="break-all">{song}</span>
                </label>
              ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Preview title="Original" text={item.original} other={after(item)} colour="text-coral" />
            <Preview title="Changed" text={after(item)} other={item.original} colour="text-leaf" />
          </div>
        </details>
      ))}

      {items?.length > 0 && (
        <button type="button" className={btn} onClick={amend} disabled={busy || !chosen.length}>
          Amend {chosen.length} playlist(s)
        </button>
      )}
      {message && <p className="text-sm text-clay-soft">{message}</p>}
    </section>
  );
}
