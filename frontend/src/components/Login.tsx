import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authenticate } from "../api";
import { useAuth } from "../auth";

const DEFAULT_HOST = "line.tivi-ott.net";

export default function Login() {
  const { setCreds } = useAuth();
  const nav = useNavigate();
  const [host, setHost] = useState(DEFAULT_HOST);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authenticate({ host, username, password });
      setCreds({ host, username, password });
      nav("/live", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "inloggen mislukt");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">
          <span className="brand-dot" />
          <span>Mijn TV</span>
        </div>
        <h1>Inloggen</h1>
        <p className="muted">Voer je IPTV-gegevens in. Ze worden alleen in je browser bewaard.</p>
        <label>
          Server
          <input
            type="text"
            value={host}
            onChange={(e) => setHost(e.target.value)}
            placeholder="line.tivi-ott.net"
            required
            autoComplete="off"
          />
        </label>
        <label>
          Gebruikersnaam
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
        </label>
        <label>
          Wachtwoord
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={loading}>
          {loading ? "Bezig met inloggen…" : "Inloggen"}
        </button>
      </form>
    </div>
  );
}
