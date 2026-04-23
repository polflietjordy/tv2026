import { useEffect, useMemo, useState } from "react";
import { listLiveCategories, listLiveStreams, streamUrl } from "../api";
import { useAuth } from "../auth";
import type { Category, Credentials, LiveStream } from "../types";
import CategoryPicker from "./CategoryPicker";
import Player from "./Player";

export default function LiveTV() {
  const { creds } = useAuth();
  const [cats, setCats] = useState<Category[]>([]);
  const [streams, setStreams] = useState<LiveStream[]>([]);
  const [catId, setCatId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<LiveStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!creds) return;
    let cancelled = false;
    setError(null);
    listLiveCategories(creds)
      .then((c) => !cancelled && setCats(c))
      .catch((e) => !cancelled && setError(String(e.message || e)));
    return () => {
      cancelled = true;
    };
  }, [creds]);

  useEffect(() => {
    if (!creds) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    listLiveStreams(creds, catId ?? undefined)
      .then((s) => !cancelled && setStreams(s))
      .catch((e) => !cancelled && setError(String(e.message || e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [creds, catId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return streams;
    return streams.filter((s) => s.name.toLowerCase().includes(q));
  }, [streams, search]);

  if (!creds) return null;

  return (
    <div className="browse">
      <CategoryPicker
        categories={cats}
        selected={catId}
        onSelect={setCatId}
        search={search}
        onSearch={setSearch}
        placeholder="Zoek zender…"
      />
      <section className="content">
        {active && (
          <div className="now-playing">
            <Player src={liveSrc(creds, active)} poster={active.stream_icon || undefined} />
            <div className="now-meta">
              <h2>{active.name}</h2>
              <button onClick={() => setActive(null)}>Sluiten</button>
            </div>
          </div>
        )}
        {error && <div className="error">{error}</div>}
        {loading && <div className="muted">Laden…</div>}
        <div className="grid channel-grid">
          {filtered.map((s) => (
            <button key={s.stream_id} className="card channel-card" onClick={() => setActive(s)}>
              {s.stream_icon ? (
                <img src={s.stream_icon} alt="" loading="lazy" referrerPolicy="no-referrer" />
              ) : (
                <div className="card-placeholder">TV</div>
              )}
              <span className="card-title">{s.name}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function liveSrc(creds: Credentials, s: LiveStream): string {
  // Prefer .m3u8 (HLS) — more resilient and seekable via buffer.
  return streamUrl(creds, "live", s.stream_id, "m3u8");
}
