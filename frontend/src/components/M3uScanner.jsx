import { useState } from "react";
import { scanPlaylists, amendPlaylists } from "../api.js";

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

export default function M3uScanner({ destination }) {
  const [items, setItems] = useState(null);
  const [picked, setPicked] = useState([]);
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
    setPicked([]);
    return data;
  }

  const scan = () =>
    run(async () => {
      const data = await load();
      if (!data.length) setMessage("No .m3u files found.");
    });

  const amend = () => {
    const files = Object.fromEntries(
      items.filter((i) => picked.includes(i.file)).map((i) => [i.file, i.original])
    );
    run(async () => {
      const { amended } = await amendPlaylists(destination, files);
      await load();
      setMessage(`Amended ${amended.length} file(s). Originals saved as .bak.`);
    });
  };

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

      {items?.map((item) => (
        <div key={item.file} className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={!item.changes}
              checked={picked.includes(item.file)}
              onChange={() =>
                setPicked((p) => (p.includes(item.file) ? p.filter((f) => f !== item.file) : [...p, item.file]))
              }
            />
            <span className="break-all">{item.file}</span>
            <span className="text-xs text-clay-soft">
              {item.changes ? `${item.changes} line(s) to fix` : "no changes"}
              {item.missing.length > 0 && `, ${item.missing.length} can't be matched`}
            </span>
          </label>
          {item.changes > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Preview title="Original" text={item.original} other={item.updated} colour="text-coral" />
              <Preview title="Changed" text={item.updated} other={item.original} colour="text-leaf" />
            </div>
          )}
        </div>
      ))}

      {items?.some((i) => i.changes > 0) && (
        <button type="button" className={btn} onClick={amend} disabled={busy || !picked.length}>
          Amend {picked.length} selected file(s)
        </button>
      )}
      {message && <p className="text-sm text-clay-soft">{message}</p>}
    </section>
  );
}
