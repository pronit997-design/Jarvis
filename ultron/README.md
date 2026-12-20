# Ultron engine (initial module)

Ultron is a local Android bridge for Jarvis. It uses Termux, Python and Termux:API for explicit speech recognition, Android text-to-speech and notifications. Its recommended zero-subscription mode connects to a local OpenAI-compatible model server; optional cloud providers are not required.

## Setup

### 1. Start a free local model on your Mac (recommended)

Install Ollama on the Mac. In Terminal run:

```sh
OLLAMA_HOST=0.0.0.0:11434 ollama serve
```

In a second Terminal window run:

```sh
ollama pull qwen2.5:3b
```

Find the Mac's private Wi-Fi IP address. Keep the Mac and Android phone on the same trusted Wi-Fi network. The model URL will be:

`http://MAC_LAN_IP:11434/v1/chat/completions`

For example, replace MAC_LAN_IP with the Mac's actual private address, such as 192.168.1.20. Do not expose this unauthenticated model endpoint to the public internet.

### 2. Set up the Android bridge

Install Termux and the separate Termux:API Android app from the same trusted distribution source. In Termux, install Git and download the repository:

```sh
pkg update -y && pkg install -y git
git clone https://github.com/pronit997-design/Jarvis.git
cd Jarvis
bash ultron/setup-termux.sh
```

When prompted, enter the Mac model URL from step 1 and model name `qwen2.5:3b`. The script installs Python and Termux:API, creates a private token, saves it with restricted file permissions, prints the token once, and starts Ultron. Keep Termux running.

### 3. Connect the Jarvis app

Open **Mini Ronit + AI** in Jarvis. Set the Ultron address to `http://127.0.0.1:8765`, paste the token printed by Termux, tap **Save connection**, then **Test bridge**. Grant microphone and notification permissions when Android asks.

If you want a phone-only model, use a compatible OpenAI-style local model server on the phone and enter its URL in the Termux setup prompt instead of the Mac URL. Phone-only inference depends on device RAM and performance.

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
