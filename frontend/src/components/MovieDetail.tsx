import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getVodInfo, streamUrl } from "../api";
import { useAuth } from "../auth";
import type { VodInfo } from "../types";
import Player from "./Player";

export default function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const { creds } = useAuth();
  const [info, setInfo] = useState<VodInfo | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!creds || !id) return;
    let cancelled = false;
    setError(null);
    setInfo(null);
    getVodInfo(creds, id)
      .then((v) => !cancelled && setInfo(v))
      .catch((e) => !cancelled && setError(String(e.message || e)));
    return () => {
      cancelled = true;
    };
  }, [creds, id]);

  if (!creds || !id) return null;

  const ext = info?.movie_data?.container_extension || "mp4";
  const src = streamUrl(creds, "movie", id, ext);

  return (
    <div className="detail">
      <Link to="/movies" className="back">
        ← Films
      </Link>
      {error && <div className="error">{error}</div>}
      {!info && !error && <div className="muted">Laden…</div>}
      {info && (
        <div className="detail-inner">
          <div className="detail-poster">
            {info.info.movie_image ? (
              <img src={info.info.movie_image} alt="" referrerPolicy="no-referrer" />
            ) : (
              <div className="card-placeholder">FILM</div>
            )}
          </div>
          <div className="detail-meta">
            <h1>{info.movie_data.name}</h1>
            {info.info.genre && <p className="muted">{info.info.genre}</p>}
            {info.info.plot && <p>{info.info.plot}</p>}
            {info.info.cast && <p><strong>Cast:</strong> {info.info.cast}</p>}
            {info.info.director && <p><strong>Regie:</strong> {info.info.director}</p>}
            {info.info.releasedate && <p><strong>Release:</strong> {info.info.releasedate}</p>}
            <button className="play" onClick={() => setPlaying(true)}>
              ▶ Afspelen
            </button>
          </div>
        </div>
      )}
      {playing && info && (
        <div className="now-playing">
          <Player src={src} poster={info.info.movie_image} />
          <div className="now-meta">
            <h2>{info.movie_data.name}</h2>
            <button onClick={() => setPlaying(false)}>Sluiten</button>
          </div>
        </div>
      )}
    </div>
  );
}
