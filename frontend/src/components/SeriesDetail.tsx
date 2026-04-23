import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getSeriesInfo, streamUrl } from "../api";
import { useAuth } from "../auth";
import type { SeriesEpisode, SeriesInfo } from "../types";
import Player from "./Player";

export default function SeriesDetail() {
  const { id } = useParams<{ id: string }>();
  const { creds } = useAuth();
  const [info, setInfo] = useState<SeriesInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playingEp, setPlayingEp] = useState<SeriesEpisode | null>(null);
  const [season, setSeason] = useState<string | null>(null);

  useEffect(() => {
    if (!creds || !id) return;
    let cancelled = false;
    setError(null);
    setInfo(null);
    getSeriesInfo(creds, id)
      .then((v) => {
        if (cancelled) return;
        setInfo(v);
        const seasons = Object.keys(v.episodes || {});
        if (seasons.length) setSeason(seasons[0]);
      })
      .catch((e) => !cancelled && setError(String(e.message || e)));
    return () => {
      cancelled = true;
    };
  }, [creds, id]);

  const seasons = useMemo(() => Object.keys(info?.episodes || {}).sort((a, b) => Number(a) - Number(b)), [info]);
  const episodes = useMemo(() => (info && season ? info.episodes[season] || [] : []), [info, season]);

  if (!creds || !id) return null;

  return (
    <div className="detail">
      <Link to="/series" className="back">
        ← Series
      </Link>
      {error && <div className="error">{error}</div>}
      {!info && !error && <div className="muted">Laden…</div>}
      {info && (
        <>
          <div className="detail-inner">
            <div className="detail-poster">
              {info.info.cover ? (
                <img src={info.info.cover} alt="" referrerPolicy="no-referrer" />
              ) : (
                <div className="card-placeholder">SERIE</div>
              )}
            </div>
            <div className="detail-meta">
              <h1>{info.info.name}</h1>
              {info.info.genre && <p className="muted">{info.info.genre}</p>}
              {info.info.plot && <p>{info.info.plot}</p>}
              {info.info.cast && <p><strong>Cast:</strong> {info.info.cast}</p>}
            </div>
          </div>
          <div className="seasons">
            {seasons.map((s) => (
              <button
                key={s}
                className={s === season ? "tab active" : "tab"}
                onClick={() => setSeason(s)}
              >
                Seizoen {s}
              </button>
            ))}
          </div>
          <div className="episode-list">
            {episodes.map((ep) => (
              <button key={ep.id} className="episode" onClick={() => setPlayingEp(ep)}>
                <span className="ep-num">E{ep.episode_num}</span>
                <span className="ep-title">{ep.title}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {playingEp && (
        <div className="now-playing">
          <Player src={streamUrl(creds, "series", playingEp.id, playingEp.container_extension || "mp4")} />
          <div className="now-meta">
            <h2>E{playingEp.episode_num} — {playingEp.title}</h2>
            <button onClick={() => setPlayingEp(null)}>Sluiten</button>
          </div>
        </div>
      )}
    </div>
  );
}
