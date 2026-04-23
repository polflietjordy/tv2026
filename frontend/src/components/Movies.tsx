import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listVodCategories, listVodStreams } from "../api";
import { useAuth } from "../auth";
import type { Category, VodStream } from "../types";
import CategoryPicker from "./CategoryPicker";

export default function Movies() {
  const { creds } = useAuth();
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<VodStream[]>([]);
  const [catId, setCatId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!creds) return;
    let cancelled = false;
    listVodCategories(creds)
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
    listVodStreams(creds, catId ?? undefined)
      .then((s) => !cancelled && setItems(s))
      .catch((e) => !cancelled && setError(String(e.message || e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [creds, catId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((s) => (s.name || "").toLowerCase().includes(q));
  }, [items, search]);

  if (!creds) return null;

  return (
    <div className="browse">
      <CategoryPicker
        categories={cats}
        selected={catId}
        onSelect={setCatId}
        search={search}
        onSearch={setSearch}
        placeholder="Zoek film…"
      />
      <section className="content">
        {error && <div className="error">{error}</div>}
        {loading && <div className="muted">Laden…</div>}
        <div className="grid poster-grid">
          {filtered.map((s) => (
            <Link key={s.stream_id} to={`/movies/${s.stream_id}`} className="card poster-card">
              {s.stream_icon ? (
                <img src={s.stream_icon} alt="" loading="lazy" referrerPolicy="no-referrer" />
              ) : (
                <div className="card-placeholder">FILM</div>
              )}
              <span className="card-title">{s.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
