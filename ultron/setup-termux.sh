#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

command -v pkg >/dev/null 2>&1 || { echo "Run this script inside Termux."; exit 1; }
pkg update -y
pkg install -y python termux-api

read -r -p "Local model URL [http://127.0.0.1:8080/v1/chat/completions]: " MODEL_URL
MODEL_URL="${MODEL_URL:-http://127.0.0.1:8080/v1/chat/completions}"
read -r -p "Model name [qwen2.5:3b]: " MODEL_NAME
MODEL_NAME="${MODEL_NAME:-qwen2.5:3b}"
TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"

mkdir -p "$HOME/.config/jarvis"
cat > "$HOME/.config/jarvis/ultron.env" <<EOF
export ULTRON_TOKEN='$TOKEN'
export ULTRON_PROVIDER='local'
export ULTRON_MODEL='$MODEL_NAME'
export ULTRON_LOCAL_URL='$MODEL_URL'
EOF
chmod 600 "$HOME/.config/jarvis/ultron.env"

cd "$(dirname "$0")/.."
echo
echo "Ultron token (paste this into Jarvis > Mini Ronit + AI):"
echo "$TOKEN"
echo
echo "Keep this Termux session running while you use the Android bridge."
source "$HOME/.config/jarvis/ultron.env"
exec python ultron/ultron.py
