# Ultron engine (initial module)

Ultron is a local Android bridge for Jarvis. It uses Termux, Python and Termux:API for explicit speech recognition, Android text-to-speech and notifications. Its recommended zero-subscription mode connects to a local OpenAI-compatible model server; optional cloud providers are not required.

## Setup
1. Install Termux and the separate Termux:API Android app from the same trusted distribution source.
2. In Termux run:
```sh
pkg update -y && pkg install -y python termux-api
mkdir -p ~/.config/jarvis
python -c 'import secrets; print(secrets.token_urlsafe(32))'
nano ~/.config/jarvis/ultron.env
```
3. Add these lines, using your own private values:
```sh
export ULTRON_TOKEN='PASTE_RANDOM_TOKEN_HERE'
export ULTRON_PROVIDER='local'
export ULTRON_MODEL='your-local-model-name'
export ULTRON_LOCAL_URL='http://127.0.0.1:8080/v1/chat/completions'
```
4. Clone this repository, then start:
```sh
source ~/.config/jarvis/ultron.env
python ultron/ultron.py
```

The server binds only to 127.0.0.1:8765 and requires the X-Jarvis-Token header. Never commit API keys or the token. Run a local model server that exposes an OpenAI-compatible /v1/chat/completions endpoint on 127.0.0.1:8080. No API key or paid inference service is needed in local mode. Optional Gemini/OpenRouter modes may have quotas or charges; they are not the default.

## Endpoints
- GET /v1/status
- POST /v1/ask with {"text":"..."}
- POST /v1/listen
- POST /v1/speak with {"text":"...","rate":0.88,"pitch":0.92}
- POST /v1/notify with {"title":"Jarvis","text":"..."}

The speech endpoints require Android microphone/notification permissions. Text-to-speech uses the voice installed and selected in Android settings; rate and pitch are tuned as a starting point, not a custom voice clone. Speech recognition availability and offline support depend on the Android speech service installed. Choose a high-quality English voice for a composed JARVIS-like delivery.

## Limitations
This is an initial bridge module with local-model API support, not yet wired into the current web UI or a finished native Android app. It does not implement always-on listening, arbitrary app control, Gmail actions or background automation. Those need explicit integration and device testing.
