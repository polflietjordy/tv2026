import Hls from "hls.js";
import { useEffect, useRef, useState } from "react";

interface Props {
  src: string;
  poster?: string;
  autoPlay?: boolean;
}

/** Video player with hls.js for non-Safari browsers. */
export default function Player({ src, poster, autoPlay = true }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    setError(null);

    const isHls = /\.m3u8(\?|$)/i.test(src);
    let hls: Hls | null = null;

    const cleanup = () => {
      if (hls) {
        hls.destroy();
        hls = null;
      }
      video.removeAttribute("src");
      video.load();
    };

    if (isHls && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 60,
        maxBufferLength: 30,
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          setError(`${data.type}: ${data.details}`);
        }
      });
    } else {
      // Safari (native HLS) or progressive MP4/TS.
      video.src = src;
    }

    if (autoPlay) {
      const tryPlay = () => video.play().catch(() => {
        // Autoplay may be blocked; user can press play.
      });
      video.addEventListener("canplay", tryPlay, { once: true });
    }

    return cleanup;
  }, [src, autoPlay]);

  return (
    <div className="player-wrap">
      <video ref={videoRef} controls playsInline poster={poster} />
      {error && <div className="player-error">Afspeelfout: {error}</div>}
    </div>
  );
}
