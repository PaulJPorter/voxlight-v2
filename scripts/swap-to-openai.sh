#!/bin/bash
# Swap pplx SDK scripts to OpenAI equivalents for external deployment
# Run this before pushing to GitHub for Railway deployment

cd "$(dirname "$0")/.."

echo "Swapping AI scripts to OpenAI versions..."

# Backup originals
cp server/generate_storyboard_image.py server/generate_storyboard_image_pplx.py
cp server/generate_dialogue_audio.py server/generate_dialogue_audio_pplx.py

# Replace with OpenAI versions
cp server/generate_storyboard_image_openai.py server/generate_storyboard_image.py
cp server/generate_dialogue_audio_openai.py server/generate_dialogue_audio.py

echo "Done! The following scripts now use OpenAI APIs:"
echo "  - server/generate_storyboard_image.py (DALL-E 3)"
echo "  - server/generate_dialogue_audio.py (OpenAI TTS)"
echo ""
echo "Make sure OPENAI_API_KEY is set in your Railway environment variables."
