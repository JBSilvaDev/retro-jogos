import math
from PIL import Image, ImageDraw, ImageFilter

def create_app_icon(size=512):
    # Base image with transparent or dark rounded background
    img = Image.new("RGBA", (size, size), (12, 16, 26, 255))
    draw = ImageDraw.Draw(img)

    scale = size / 512.0

    # Draw rounded app icon container
    # Pencil (diagonal)
    # Pencil center: (256, 256), rotated 45 deg
    pencil_img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pdraw = ImageDraw.Draw(pencil_img)

    # We draw pencil along vertical axis and then rotate
    cx, cy = size / 2, size / 2
    pw = 28 * scale
    ph = 420 * scale

    # Pencil body
    top_y = cy - ph / 2 + 30 * scale
    bot_y = cy + ph / 2 - 40 * scale
    pdraw.rectangle([cx - pw/2, top_y, cx + pw/2, bot_y], fill="#f3c68f", outline="#223a8a", width=int(max(1, 4 * scale)))
    pdraw.line([cx - pw/6, top_y, cx - pw/6, bot_y], fill="#223a8a", width=int(max(1, 3 * scale)))
    pdraw.line([cx + pw/6, top_y, cx + pw/6, bot_y], fill="#223a8a", width=int(max(1, 3 * scale)))

    # Eraser
    eraser_h = 30 * scale
    pdraw.rounded_rectangle([cx - pw/2, top_y - eraser_h, cx + pw/2, top_y], radius=int(6*scale), fill="#eb6b56", outline="#223a8a", width=int(max(1, 4 * scale)))
    # Ferrule band
    pdraw.rectangle([cx - pw/2, top_y - 8*scale, cx + pw/2, top_y], fill="#f8f5ec", outline="#223a8a", width=int(max(1, 3 * scale)))

    # Pencil tip
    pdraw.polygon([
        (cx - pw/2, bot_y),
        (cx + pw/2, bot_y),
        (cx, bot_y + 40*scale)
    ], fill="#f3c68f", outline="#223a8a")
    # Graphite point
    pdraw.polygon([
        (cx - pw/4, bot_y + 22*scale),
        (cx + pw/4, bot_y + 22*scale),
        (cx, bot_y + 40*scale)
    ], fill="#223a8a")

    # Rotate pencil by 45 degrees
    pencil_rot = pencil_img.rotate(-45, resample=Image.BICUBIC, center=(cx, cy))
    img.paste(pencil_rot, (0, 0), pencil_rot)

    # Paper polygon
    # Points from SVG: 154,88 358,88 424,154 424,358 358,424 154,424 88,358 88,154
    paper_pts = [
        (154 * scale, 88 * scale),
        (358 * scale, 88 * scale),
        (424 * scale, 154 * scale),
        (424 * scale, 358 * scale),
        (358 * scale, 424 * scale),
        (154 * scale, 424 * scale),
        (88 * scale, 358 * scale),
        (88 * scale, 154 * scale),
    ]

    # Paper shadow
    shadow_img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow_img)
    sdraw.polygon(paper_pts, fill=(0, 0, 0, 160))
    shadow_img = shadow_img.filter(ImageFilter.GaussianBlur(12 * scale))
    # Offset shadow downwards
    img.paste(shadow_img, (0, int(6 * scale)), shadow_img)

    # Paper Base
    paper_img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pdraw = ImageDraw.Draw(paper_img)
    pdraw.polygon(paper_pts, fill="#fbf6e8")

    # Blue horizontal ruled lines
    for line_y in [122, 154, 186, 218, 250, 282, 314, 346, 378, 410]:
        pdraw.line([(88 * scale, line_y * scale), (424 * scale, line_y * scale)], fill="#9db8d4", width=int(max(1, 2.5 * scale)))

    # Red vertical margin line
    pdraw.line([(126 * scale, 88 * scale), (126 * scale, 424 * scale)], fill="#e08b8b", width=int(max(1, 3 * scale)))

    # Center fold crease
    pdraw.line([(256 * scale, 88 * scale), (256 * scale, 424 * scale)], fill="#d5c8a9", width=int(max(1, 2 * scale)))

    # Mask to paper polygon
    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.polygon(paper_pts, fill=255)

    img.paste(paper_img, (0, 0), mask)

    # Curled corners
    # Draw corner curls
    curl_draw = ImageDraw.Draw(img)
    # Top-Left corner
    curl_draw.polygon([(154*scale, 88*scale), (88*scale, 154*scale), (130*scale, 130*scale)], fill="#e5d9bc", outline="#dfd3b6")
    # Top-Right corner
    curl_draw.polygon([(358*scale, 88*scale), (424*scale, 154*scale), (382*scale, 130*scale)], fill="#e5d9bc", outline="#dfd3b6")
    # Bottom-Left corner
    curl_draw.polygon([(154*scale, 424*scale), (88*scale, 358*scale), (130*scale, 382*scale)], fill="#e5d9bc", outline="#dfd3b6")
    # Bottom-Right corner
    curl_draw.polygon([(358*scale, 424*scale), (424*scale, 358*scale), (382*scale, 382*scale)], fill="#e5d9bc", outline="#dfd3b6")

    # Hand-drawn Blue X: (158, 202) to (234, 306) and (234, 202) to (158, 306)
    x_width = int(max(2, 16 * scale))
    curl_draw.line([(158 * scale, 202 * scale), (234 * scale, 306 * scale)], fill="#223a8a", width=x_width)
    curl_draw.line([(234 * scale, 202 * scale), (158 * scale, 306 * scale)], fill="#223a8a", width=x_width)

    # Hand-drawn Coral Red O: center (314, 256), rx=46, ry=54
    o_box = [
        (314 - 46) * scale,
        (256 - 54) * scale,
        (314 + 46) * scale,
        (256 + 54) * scale
    ]
    curl_draw.ellipse(o_box, outline="#eb6b56", width=int(max(2, 16 * scale)))

    return img

if __name__ == "__main__":
    icon512 = create_app_icon(512)
    icon512.save("assets/icon-512.png", "PNG")
    icon512.save("assets/icon.png", "PNG")

    icon192 = create_app_icon(192)
    icon192.save("assets/icon-192.png", "PNG")

    icon_apple = create_app_icon(180)
    icon_apple.save("assets/apple-touch-icon.png", "PNG")

    print("Icons generated successfully!")
