"""Generate dialogue audio via OpenAI TTS. Called from Node.js via subprocess.

Usage:
    echo '{"text":"Hello world","voice":"alloy"}' | python generate_dialogue_audio_openai.py

Returns JSON: {"audio":"data:audio/mp3;base64,..."}
"""
import base64
import json
import os
import sys
import urllib.request

# Map Voxlight voice names to OpenAI TTS voices
VOICE_MAP = {
    "kore": "alloy",
    "charon": "echo",
    "fenrir": "fable",
    "aoede": "nova",
    "puck": "shimmer",
    "alloy": "alloy",
    "echo": "echo",
    "fable": "fable",
    "nova": "nova",
    "shimmer": "shimmer",
    "onyx": "onyx",
}


def main():
    data = json.loads(sys.stdin.read())
    text = data["text"]
    voice_input = data.get("voice", "alloy")

    api_key = os.environ.get("OPENAI_API_KEY", "")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY environment variable not set")

    voice = VOICE_MAP.get(voice_input, "alloy")

    payload = json.dumps({
        "model": "tts-1",
        "input": text,
        "voice": voice,
        "response_format": "mp3",
    }).encode()

    req = urllib.request.Request(
        "https://api.openai.com/v1/audio/speech",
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
