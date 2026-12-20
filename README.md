# Jarvis — Android + web personal assistant

Jarvis is a free, installable Android shell and web companion. The interface includes the existing job-search workspace plus a Mini Ronit assistant panel with private on-device avatar photo storage, local conversation history, editable memory, backup import/export, voice controls, and a connection to the Ultron Termux bridge.

## What is implemented

- Capacitor Android packaging and a GitHub Actions debug APK build.
- Mini Ronit avatar photo picker; the selected image is stored locally on the device and is not committed to this repository.
- Local conversation history and editable memory.
- Manual JSON backup/import for moving chat, memory and avatar between Mac and Android.
- Ultron bridge connection test, model-backed chat, Android speech input/output, notification reminders and HTTP(S) URL opening.
- Free local-model mode; the recommended model runs on a Mac with Ollama and can be reached by the Android bridge over a trusted private Wi-Fi network.

## Setup

Follow [ultron/README.md](ultron/README.md) for Mac model and Android Termux setup. The Termux bridge must be running for Ultron actions. The app's debug APK is built by the **Build Jarvis Android APK** workflow under GitHub Actions.

## Not yet implemented / not verified

This is not yet the finished autonomous assistant. It does not include always-on listening, arbitrary app control, direct Gmail/Google Calendar OAuth, automatic cross-device cloud sync, or reminders that survive Termux shutdown/reboot. The APK has not been physically tested on the target OPPO phone. The Mini Ronit face image must be selected inside the app on the device (or transferred with a private backup); no personal photo is embedded in the public repository.

All core source and build tooling are free. Running a local model requires a compatible device/computer and consumes its resources. No paid API is required by the default local mode.
