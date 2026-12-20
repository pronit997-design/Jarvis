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
export ULTRON_LOCAL_URL='http://MAC_LAN_IP:11434/v1/chat/completions'
```
4. Clone this repository, then start:
```sh
source ~/.config/jarvis/ultron.env
python ultron/ultron.py
```

The server binds only to 127.0.0.1:8765 and requires the X-Jarvis-Token header. Never commit API keys or the token. For a free Mac-hosted model, install Ollama on the Mac, then run OLLAMA_HOST=0.0.0.0:11434 ollama serve. In a second Mac terminal run ollama pull qwen2.5:3b. Find the Mac's private Wi-Fi IP address and put it in ULTRON_LOCAL_URL above, for example http://192.168.1.20:11434/v1/chat/completions. Keep the Mac and Android phone on the same trusted Wi-Fi network. The model runs on the Mac; the phone talks to the Termux bridge. A phone-only setup needs a compatible local model server on the phone instead. No API key or paid inference service is required. Optional Gemini/OpenRouter modes may have quotas or charges; they are not the default.

## Endpoints
- GET /v1/status
- POST /v1/ask with {"text":"..."}
- POST /v1/listen
- POST /v1/speak with {"text":"...","rate":0.88,"pitch":0.92}
- POST /v1/notify with {"title":"Jarvis","text":"..."}

The speech endpoints require Android microphone/notification permissions. Text-to-speech uses the voice installed and selected in Android settings; rate and pitch are tuned as a starting point, not a custom voice clone. Speech recognition availability and offline support depend on the Android speech service installed. Choose a high-quality English voice for a composed JARVIS-like delivery.

## Limitations
This is an initial bridge module with local-model API support, not yet wired into the current web UI or a finished native Android app. It does not implement always-on listening, arbitrary app control, Gmail actions or background automation. Those need explicit integration and device testing.


## New app integration

The Android UI now includes a Mini Ronit assistant panel, device-local conversation history and memory, private avatar photo storage, portable memory/chat/avatar backup import/export for manual Mac–Android transfer, Ultron connection testing, voice input/output, and reminder scheduling. The Termux bridge supports local-model chat, speech, notifications, reminders and opening HTTP(S) links. Termux must remain running for bridge actions; scheduled reminders are in-memory and do not survive a Termux stop or phone reboot. Always-on listening, arbitrary app control, direct Gmail/Calendar OAuth, cross-device cloud sync and persistent background scheduling are not implemented yet. Test the APK on the target phone before treating these features as production-ready.
