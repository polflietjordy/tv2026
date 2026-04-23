# Mijn TV — IPTV web player

Een webgebaseerde IPTV-speler voor Xtream Codes panels met live TV, films en
series. Draait in elke moderne browser (inclusief op een ziekenhuis-WiFi of
een publiek netwerk) zolang het netwerk uitgaande HTTPS naar de deployment
toestaat.

## Architectuur

```
Browser (React + hls.js)  ──HTTPS──►  Backend proxy (FastAPI, Fly.io AMS)
                                              │
                                              ▼
                                      Xtream Codes server
                                      (line.tivi-ott.net)
```

Waarom een backend-proxy?

* Sommige Xtream-servers eisen een realistische `User-Agent` — zonder header
  sluiten ze de verbinding.
* Stream-endpoints zijn vaak geo-gelocked naar EU/NL IP-adressen.
* De ziekenhuis-WiFi kan directe verbindingen naar de IPTV-host blokkeren,
  maar HTTPS naar onze `fly.dev` hostnaam niet.

## Mappen

* `backend/` — FastAPI proxy. Stateless: credentials komen per request van de
  client en worden nooit gelogd.
* `frontend/` — Vite + React app met hls.js.

## Lokaal ontwikkelen

Backend (poort 8000):
```bash
cd backend
uv venv && source .venv/bin/activate
uv pip install -e .
uvicorn app.main:app --reload
```

Frontend (poort 5173, proxied naar de backend):
```bash
cd frontend
npm install
npm run dev
```

## Credentials

Je vult je server, gebruikersnaam en wachtwoord eenmalig in op het
inlogscherm. Ze worden opgeslagen in `localStorage` in je browser en bij
elk verzoek mee naar de proxy gestuurd — niets wordt server-side bewaard
en er komen geen credentials in deze repo terecht.
