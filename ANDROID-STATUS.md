# Jarvis Android status

This branch adds the first native Android shell for the existing Jarvis web interface.

## Current implementation
- Android application module (com.pronit.jarvis), minimum Android 8.0 (API 26).
- WebView shell loads the published Jarvis interface at https://pronit997-design.github.io/Jarvis/.
- JavaScript and DOM storage are enabled for the existing interface.
- External links are handed to Android instead of being kept inside the app.
- GitHub Actions builds a debug APK and uploads it as a workflow artifact.

## Not yet implemented or verified
- The Mini Ronit personal avatar is not bundled yet. The supplied photo must not be placed in this public repository without a separate decision to publish it.
- The native app does not yet connect the Ultron Python bridge to the interface.
- WebView speech recognition support varies by Android/WebView version; microphone permission and end-to-end voice behavior still need device testing.
- No release signing, Play Store packaging, or physical-device test has been completed.

## Build
Run the Build Android APK workflow from GitHub Actions. Download the jarvis-android-debug artifact after the workflow succeeds.
