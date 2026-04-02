#!/bin/bash
# Swap all AI backends to xAI Grok APIs for external deployment
# Run this before pushing to GitHub for Railway deployment

cd "$(dirname "$0")/.."

echo "Swapping all AI backends to xAI Grok..."

# Backup originals (pplx sandbox versions)
[ ! -f server/generate_storyboard_image_pplx.py ] && cp server/generate_storyboard_image.py server/generate_storyboard_image_pplx.py
[ ! -f server/generate_dialogue_audio_pplx.py ] && cp server/generate_dialogue_audio.py server/generate_dialogue_audio_pplx.py
[ ! -f server/ai_anthropic.ts ] && cp server/ai.ts server/ai_anthropic.ts

# Replace with xAI versions
cp server/generate_storyboard_image_xai.py server/generate_storyboard_image.py
cp server/generate_dialogue_audio_xai.py server/generate_dialogue_audio.py
cp server/ai_xai.ts server/ai.ts

echo "Done! All AI backends now use xAI Grok:"
echo "  - server/ai.ts → Grok (grok-3-mini) via OpenAI-compatible API"
echo "  - server/generate_storyboard_image.py → Grok Imagine (grok-imagine-image)"
echo "  - server/generate_dialogue_audio.py → xAI TTS API"
echo ""
echo "Set XAI_API_KEY in your Railway environment variables."
echo "Get your key at: https://console.x.ai"
