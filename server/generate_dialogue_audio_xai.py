"""Generate dialogue audio via xAI TTS API. Called from Node.js via subprocess.

Usage:
    echo '{"text":"Hello world","voice":"eve"}' | python generate_dialogue_audio_xai.py

Returns JSON: {"audio":"data:audio/mp3;base64,..."}
"""
import base64
import json
import os
import sys
import urllib.request

# Map Voxlight/legacy voice names to xAI TTS voices
VOICE_MAP = {
    # xAI native voices
    "eve": "eve",
    "ara": "ara",
    "rex": "rex",
    "sal": "sal",
    "leo": "leo",
    # Legacy Voxlight voice mappings
    "kore": "ara",       # warm, friendly
    "charon": "rex",     # confident, clear
    "fenrir": "leo",     # authoritative
    "aoede": "eve",      # energetic
    "puck": "sal",       # smooth, balanced
    # OpenAI voice mappings (in case they're in the DB)
    "alloy": "sal",
    "echo": "rex",
    "fable": "eve",
    "nova": "ara",
    "shimmer": "eve",
    "onyx": "leo",
}


def main():
    data = json.loads(sys.stdin.read())
    text = data["text"]
    voice_input = data.get("voice", "eve")

    api_key = os.environ.get("XAI_API_KEY", "")
    if not api_key:
        raise RuntimeError("XAI_API_KEY environment variable not set")

    voice = VOICE_MAP.get(voice_input.lower(), "eve")

    payload = json.dumps({
        "text": text,
        "voice_id": voice,
        "language": "en",
        "output_format": {
            "codec": "mp3",
            "sample_rate": 44100,
            "bit_rate": 128000,
        },
    }).encode()

    req = urllib.request.Request(
        "https://api.x.ai/v1/tts",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )

    with urllib.request.urlopen(req, timeout=60) as resp:
        audio_bytes = resp.read()

    b64 = base64.b64encode(audio_bytes).decode("utf-8")
    print(json.dumps({"audio": f"data:audio/mp3;base64,{b64}"}))


if __name__ == "__main__":
    main()
