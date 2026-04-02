"""Generate storyboard images via OpenAI DALL-E 3. Called from Node.js via subprocess.

Usage:
    echo '{"prompt":"...","aspect_ratio":"16:9","art_style":"sketch","header_text":"...","footer_text":"...","output_path":"/path/to/save.png"}' | python generate_storyboard_image_openai.py

Returns JSON: {"image_path":"/api/images/abc123.png"} when output_path is provided,
or legacy {"image":"data:image/png;base64,..."} when output_path is omitted.
"""
import asyncio
import base64
import io
import json
import os
import sys
import textwrap
import urllib.request

# Reuse art style prompts from original
ART_STYLE_PROMPTS = {
    "sketch": "pencil sketch, charcoal drawing style, loose linework, grayscale, black and white storyboard",
    "realistic": "photorealistic pencil drawing, detailed shading, grayscale, black and white, cinematographic storyboard",
    "watercolor": "watercolor painting style, soft color washes, bleed effects, painterly brushstrokes, muted palette storyboard",
    "ink-wash": "sumi-e ink wash painting, fluid brushwork, black ink on white, East Asian brush technique, atmospheric storyboard",
    "noir": "film noir style, high contrast, deep shadows, dramatic chiaroscuro lighting, grayscale, black and white storyboard",
    "70s-gritty": "1970s gritty cinema aesthetic, grainy film texture, desaturated colors, naturalistic lighting, New Hollywood style storyboard",
    "technicolor": "1950s Technicolor vivid saturated colors, golden age Hollywood glamour, rich warm tones, cinematic storyboard",
    "neon-noir": "cyberpunk neon noir, dark urban streets, neon lighting reflections, rain-soaked, Blade Runner aesthetic storyboard",
    "anime-modern": "modern anime style, clean linework, cel shading, vibrant colors, Japanese animation, detailed storyboard",
    "anime-90s": "1990s anime style like Akira and Ghost in the Shell, detailed mechanical design, atmospheric, dark tones storyboard",
    "anime-80s": "1980s retro anime style, high detail, earthy muted tones, vintage cel animation aesthetic, Macross era storyboard",
    "ghibli": "Studio Ghibli style, soft painterly watercolor, pastoral scenic, warm natural colors, Miyazaki-esque gentle detailed storyboard",
    "manga": "black and white manga style, screentone shading, dynamic panel composition, clean ink linework, Japanese comic storyboard",
    "comic": "comic book style, bold ink lines, halftone dots, high contrast, dynamic composition, superhero comic storyboard",
    "graphic-novel": "graphic novel style, moody painted panels, muted color palette, atmospheric lighting, literary comic storyboard",
    "pop-art": "pop art style, Warhol and Lichtenstein inspired, bold flat colors, Ben-Day dots, high contrast storyboard",
    "stop-motion": "stop motion animation style, claymation puppet texture, tactile materials, visible handcraft, Laika studio aesthetic storyboard",
    "tim-burton": "Tim Burton gothic style, spindly distorted figures, high contrast black and white, whimsical-dark, German Expressionist storyboard",
    "wes-anderson": "Wes Anderson style, perfectly symmetrical composition, pastel color palette, dollhouse aesthetic, meticulous set design storyboard",
    "pixel-art": "pixel art retro game style, 16-bit aesthetic, limited palette, crisp pixels, nostalgic video game storyboard",
    "anime": "anime style, manga illustration, clean linework, cel shading, Japanese animation storyboard",
}

# DALL-E 3 supported sizes mapped from aspect ratios
DALLE_SIZES = {
    "16:9": "1792x1024",
    "2.35:1": "1792x1024",
    "2.39:1": "1792x1024",
    "1.85:1": "1792x1024",
    "4:3": "1024x1024",
    "1:1": "1024x1024",
    "9:16": "1024x1792",
    "1.33:1": "1024x1024",
    "1.66:1": "1792x1024",
    "2.76:1": "1792x1024",
}


def add_text_overlays(image_b64: str, header_text: str, footer_text: str) -> str:
    """Add header and footer text overlays to a base64-encoded image."""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return image_b64

    img_data = base64.b64decode(image_b64)
    img = Image.open(io.BytesIO(img_data)).convert("RGBA")
    width, height = img.size
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    header_font_size = max(14, int(width * 0.022))
    footer_font_size = max(12, int(width * 0.018))
    footer_small_size = max(11, int(width * 0.015))
    try:
        header_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", header_font_size)
        footer_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", footer_font_size)
        footer_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", footer_small_size)
    except (OSError, IOError):
        header_font = ImageFont.load_default()
        footer_font = ImageFont.load_default()
        footer_small = ImageFont.load_default()
    padding = int(width * 0.015)
    if header_text:
        bbox = draw.textbbox((0, 0), header_text, font=header_font)
        text_h = bbox[3] - bbox[1]
        bar_h = text_h + padding * 2
        draw.rectangle([(0, 0), (width, bar_h)], fill=(0, 0, 0, 200))
        draw.text((padding, padding), header_text, fill=(255, 255, 255, 240), font=header_font)
    if footer_text:
        lines = footer_text.split("\n")
        wrapped_lines = []
        max_chars = max(40, int(width / (footer_font_size * 0.6)))
        for i, line in enumerate(lines):
            if i == 0 and len(line) > max_chars:
                wrapped = textwrap.wrap(line, width=max_chars)
                wrapped_lines.extend(wrapped[:2])
                if len(wrapped) > 2:
                    wrapped_lines[-1] = wrapped_lines[-1][:max_chars - 3] + "..."
            else:
                wrapped_lines.append(line)
        total_text_h = 0
        line_heights = []
        for i, line in enumerate(wrapped_lines):
            font = footer_small if (i == len(wrapped_lines) - 1 and len(wrapped_lines) > 1) else footer_font
            bbox = draw.textbbox((0, 0), line, font=font)
            lh = bbox[3] - bbox[1]
            line_heights.append(lh)
            total_text_h += lh
        line_spacing = int(footer_font_size * 0.3)
        total_text_h += line_spacing * (len(wrapped_lines) - 1) if len(wrapped_lines) > 1 else 0
        bar_h = total_text_h + padding * 2
        bar_top = height - bar_h
        draw.rectangle([(0, bar_top), (width, height)], fill=(0, 0, 0, 200))
        y = bar_top + padding
        for i, line in enumerate(wrapped_lines):
            font = footer_small if (i == len(wrapped_lines) - 1 and len(wrapped_lines) > 1) else footer_font
            color = (200, 200, 200, 220) if (i == len(wrapped_lines) - 1 and len(wrapped_lines) > 1) else (255, 255, 255, 240)
            draw.text((padding, y), line, fill=color, font=font)
            y += line_heights[i] + line_spacing
    result = Image.alpha_composite(img, overlay).convert("RGB")
    buf = io.BytesIO()
    result.save(buf, format="PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode("utf-8")


def generate(prompt: str, aspect_ratio: str = "16:9", art_style: str = "sketch") -> str:
    """Generate image via OpenAI DALL-E 3 API."""
    api_key = os.environ.get("OPENAI_API_KEY", "")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY environment variable not set")

    style_desc = ART_STYLE_PROMPTS.get(art_style, ART_STYLE_PROMPTS["sketch"])
    full_prompt = f"{style_desc}. {prompt}"
    size = DALLE_SIZES.get(aspect_ratio, "1792x1024")

    payload = json.dumps({
        "model": "dall-e-3",
        "prompt": full_prompt,
        "n": 1,
        "size": size,
        "response_format": "b64_json",
    }).encode()

    req = urllib.request.Request(
        "https://api.openai.com/v1/images/generations",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )

    with urllib.request.urlopen(req, timeout=120) as resp:
        result = json.loads(resp.read())

    return result["data"][0]["b64_json"]


def main():
    input_data = json.loads(sys.stdin.read())
    prompt = input_data["prompt"]
    aspect_ratio = input_data.get("aspect_ratio", "16:9")
    art_style = input_data.get("art_style", "sketch")
    header_text = input_data.get("header_text", "")
    footer_text = input_data.get("footer_text", "")
    output_path = input_data.get("output_path", "")

    raw_b64 = generate(prompt, aspect_ratio, art_style)

    if header_text or footer_text:
        final_b64 = add_text_overlays(raw_b64, header_text, footer_text)
    else:
        final_b64 = raw_b64

    if output_path:
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        img_bytes = base64.b64decode(final_b64)
        with open(output_path, "wb") as f:
            f.write(img_bytes)
        filename = os.path.basename(output_path)
        print(json.dumps({"image_path": f"/api/images/{filename}"}))
    else:
        print(json.dumps({"image": f"data:image/png;base64,{final_b64}"}))


if __name__ == "__main__":
    main()
