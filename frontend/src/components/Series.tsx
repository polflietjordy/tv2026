import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listSeries, listSeriesCategories } from "../api";
import { useAuth } from "../auth";
import type { Category, Series as SeriesT } from "../types";
import CategoryPicker from "./CategoryPicker";

export default function Series() {
  const { creds } = useAuth();
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<SeriesT[]>([]);
  const [catId, setCatId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!creds) return;
    let cancelled = false;
    listSeriesCategories(creds)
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
    listSeries(creds, catId ?? undefined)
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
        placeholder="Zoek serie…"
      />
      <section className="content">
        {error && <div className="error">{error}</div>}
        {loading && <div className="muted">Laden…</div>}
        <div className="grid poster-grid">
          {filtered.map((s) => (
            <Link key={s.series_id} to={`/series/${s.series_id}`} className="card poster-card">
              {s.cover ? (
                <img src={s.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />
              ) : (
                <div className="card-placeholder">SERIE</div>
              )}
              <span className="card-title">{s.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
