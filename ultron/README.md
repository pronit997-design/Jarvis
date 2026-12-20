# Ultron engine (initial module)

Ultron is a local Android bridge for Jarvis. It uses Termux, Python and Termux:API for explicit speech recognition, Android text-to-speech and notifications, and connects to Gemini or OpenRouter for AI responses.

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
export ULTRON_PROVIDER='gemini'
export ULTRON_MODEL='gemini-2.0-flash'
export GEMINI_API_KEY='YOUR_PRIVATE_KEY'
```
4. Clone this repository, then start:
```sh
source ~/.config/jarvis/ultron.env
python ultron/ultron.py
```

The server binds only to 127.0.0.1:8765 and requires the X-Jarvis-Token header. Never commit API keys or the token. Use ULTRON_PROVIDER=openrouter and OPENROUTER_API_KEY instead if desired.

## Endpoints
- GET /v1/status
- POST /v1/ask with {"text":"..."}
- POST /v1/listen
- POST /v1/speak with {"text":"...","rate":0.88,"pitch":0.92}
- POST /v1/notify with {"title":"Jarvis","text":"..."}

The speech endpoints require Android microphone/notification permissions. Text-to-speech uses the voice installed and selected in Android settings; rate and pitch are tuned as a starting point, not a custom voice clone. Choose a high-quality English voice for a composed JARVIS-like delivery.

## Limitations
This is an initial bridge module, not yet wired into the current web UI or a native Android app. It does not implement always-on listening, arbitrary app control, Gmail actions or background automation. Those need explicit integration and device testing.
