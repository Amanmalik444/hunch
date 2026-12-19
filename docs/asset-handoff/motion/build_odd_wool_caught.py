"""
Editable, reproducible recipe for the revised Odd Wool "Caught (final guess failed)" reveal effect.

Built around the exact existing BlackSheepMascot SVG silhouette from:
  apps/web/src/games/odd-wool/OddWoolStage.tsx (lines 101-156)

Dependencies: Python 3 + Pillow + rsvg-convert + headless Chromium (override paths with\nRSVG_CONVERT / CHROME_BIN; no third-party art, no new app runtime).
All generated SVG layers use transparent backgrounds and transform/opacity motion only.
Verdict copy and controls remain visible and interactive from t = 0.00s.
"""

import io
import math
import os
import shutil
import subprocess
import tempfile
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.dirname(os.path.abspath(__file__))
LAYERS = os.path.join(OUT, "layers")
os.makedirs(LAYERS, exist_ok=True)
WORK = os.path.join(tempfile.gettempdir(), "mwp_odd_wool_caught_frames")
os.makedirs(WORK, exist_ok=True)

def find_tool(env_var, *names):
    """Resolve a CLI from an env override or PATH so the recipe runs on any machine."""
    path = os.environ.get(env_var) or next(filter(None, map(shutil.which, names)), None)
    if not path:
        raise SystemExit(f"Missing {names[0]}: install it or set {env_var}=/path/to/binary")
    return path


# Exact tokens from packages/ui/src/theme.css
FELT = "#12151C"
PANEL = "#1C212E"
IVORY = "#FBF8F1"
INK = "#111827"
TEXT = "#F8FAFC"
MUTED = "#94A3B8"
EMERALD = "#10B981"
GOLD = "#F59E0B"
CORAL = "#EF4444"

# Exact BlackSheepMascot wool-cloud & caught face paths (OddWoolStage.tsx:115, 122-123)
SHEEP_BODY_PATH = (
    "M25 67c-13 0-19-9-16-19-7-10 0-22 11-22 2-13 17-18 27-9 "
    "10-10 26-7 31 5 15-5 27 5 25 17 12 7 11 25-2 29-8 12-24 13-34 5"
    "-11 9-27 8-35-1-3 3-8 5-13 5Z"
)
SHEEP_X_EYES = "m41 48 12 12m0-12L41 60m27-12 12 12m0-12L68 60"
SHEEP_FROWN = "M47 72q13-12 26 0"

# Layer viewport: centered around the 96x64px sheep inside a 220x132px transparent box
# (Sheep viewBox 120x90 rendered at 96x72 centered at cx=110, cy=66)
LW, LH = 220, 132
CX, CY = 110.0, 66.0

# 6 subtle tabletop sparks (angles keep clear of bottom verdict text!)
SPARKS = [
    (-158, GOLD, 4.2, "diamond"),
    (-128, EMERALD, 3.6, "circle"),
    (-90, IVORY, 3.4, "diamond"),
    (-52, EMERALD, 3.6, "circle"),
    (-22, GOLD, 4.2, "diamond"),
    (18, GOLD, 3.2, "circle"),
    (162, GOLD, 3.2, "circle"),
]


def clamp(v, lo=0.0, hi=1.0):
    return max(lo, min(hi, v))


def ease_out_cubic(t):
    return 1.0 - (1.0 - t) ** 3


def ease_out_back(t):
    c1 = 1.70158
    c3 = c1 + 1.0
    return 1.0 + c3 * (t - 1.0) ** 3 + c1 * (t - 1.0) ** 2


def sheep_transform(t):
    """Exact transform of the existing BlackSheepMascot (0.00 -> 0.78s)."""
    if t <= 0.14:
        p = ease_out_cubic(clamp(t / 0.14))
        rot = -12.0 * p
        sc = 1.0 - 0.11 * p
        ty = 3.0 * p
    elif t <= 0.42:
        p = ease_out_back(clamp((t - 0.14) / 0.28))
        rot = -12.0 + 4.0 * p  # settles at -8 deg (existing caught pose!)
        sc = 0.89 + 0.05 * p   # settles at 0.94 (existing caught pose!)
        ty = 3.0 * (1.0 - clamp((t - 0.14) / 0.24))
    else:
        rot = -8.0
        sc = 0.94
        ty = 0.0
    return rot, sc, ty


def write_static_layers():
    """Export standalone transparent SVG layers for Copilot to animate with CSS/Motion."""
    # 1. Spotlight ring layer (behind sheep)
    spotlight_svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {LW} {LH}" width="{LW}" height="{LH}" fill="none">
  <ellipse cx="{CX}" cy="{CY}" rx="64" ry="42" stroke="{GOLD}" stroke-width="3.5" stroke-opacity="0.9"/>
  <ellipse cx="{CX}" cy="{CY}" rx="54" ry="34" stroke="{EMERALD}" stroke-width="2.5" stroke-opacity="0.75"/>
</svg>
"""
    open(os.path.join(LAYERS, "layer-spotlight-ring.svg"), "w").write(spotlight_svg)

    # 2. Burst sparks layer (peak moment reference, around sheep; clears verdict text below)
    spark_els = []
    for deg, col, sz, kind in SPARKS:
        rad = math.radians(deg)
        px = CX + math.cos(rad) * 80.0
        py = CY + math.sin(rad) * 48.0
        if kind == "diamond":
            spark_els.append(
                f'  <rect x="{px - sz:.1f}" y="{py - sz:.1f}" width="{sz * 2:.1f}" height="{sz * 2:.1f}" '
                f'rx="1.2" fill="{col}" transform="rotate({deg + 45:.1f} {px:.1f} {py:.1f})"/>'
            )
        else:
            spark_els.append(f'  <circle cx="{px:.1f}" cy="{py:.1f}" r="{sz:.1f}" fill="{col}"/>')
    sparks_svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {LW} {LH}" width="{LW}" height="{LH}" fill="none">\n'
        + "\n".join(spark_els)
        + "\n</svg>\n"
    )
    open(os.path.join(LAYERS, "layer-burst-sparks.svg"), "w").write(sparks_svg)

    # 3. Resting halo accent (subtle final accent behind sheep, static after 0.78s)
    resting_svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {LW} {LH}" width="{LW}" height="{LH}" fill="none">
  <ellipse cx="{CX}" cy="{CY}" rx="60" ry="39" stroke="{GOLD}" stroke-width="2" stroke-opacity="0.40" stroke-dasharray="6 6"/>
  <ellipse cx="{CX}" cy="{CY}" rx="52" ry="33" stroke="{EMERALD}" stroke-width="1.5" stroke-opacity="0.28"/>
</svg>
"""
    open(os.path.join(LAYERS, "layer-resting-halo.svg"), "w").write(resting_svg)

    # 4. Transparent static reduced-motion frame (existing BlackSheepMascot caught pose + resting halo)
    static_svg = render_scene_svg(0.78, include_bg=False, reduced_motion=True)
    static_path = os.path.join(OUT, "odd-wool-caught-static.svg")
    open(static_path, "w").write(static_svg)
    res = subprocess.run(
        [find_tool("RSVG_CONVERT", "rsvg-convert"), "-w", str(LW * 2), "-h", str(LH * 2), static_path],
        capture_output=True,
        check=True,
    )
    open(os.path.join(OUT, "odd-wool-caught-static.png"), "wb").write(res.stdout)


def render_scene_svg(t, include_bg=False, reduced_motion=False):
    """Render the caught sheep + transparent effect layers at time t (seconds)."""
    if reduced_motion:
        rot, sc, ty = -8.0, 0.94, 0.0
        ring_g = f"""
  <ellipse cx="{CX}" cy="{CY}" rx="60" ry="39" stroke="{GOLD}" stroke-width="2" stroke-opacity="0.42" stroke-dasharray="6 6"/>
  <ellipse cx="{CX}" cy="{CY}" rx="52" ry="33" stroke="{EMERALD}" stroke-width="1.5" stroke-opacity="0.30"/>"""
        spark_g = ""
    else:
        rot, sc, ty = sheep_transform(t)
        # Spotlight gold ring (0.10 -> 0.50s)
        ring_g = ""
        if t >= 0.10:
            p = clamp((t - 0.10) / 0.40)
            e = ease_out_cubic(p)
            op = (1.0 - p) * 0.88 if p > 0.2 else (p / 0.2) * 0.88
            ring_g += (
                f'\n  <ellipse cx="{CX}" cy="{CY}" rx="{48 + 34 * e:.1f}" ry="{31 + 22 * e:.1f}" '
                f'stroke="{GOLD}" stroke-width="3.5" stroke-opacity="{op:.2f}"/>'
            )
        # Emerald echo ring (0.16 -> 0.54s)
        if t >= 0.16:
            p2 = clamp((t - 0.16) / 0.38)
            e2 = ease_out_cubic(p2)
            op2 = (1.0 - p2) * 0.68 if p2 > 0.2 else (p2 / 0.2) * 0.68
            ring_g += (
                f'\n  <ellipse cx="{CX}" cy="{CY}" rx="{44 + 26 * e2:.1f}" ry="{28 + 16 * e2:.1f}" '
                f'stroke="{EMERALD}" stroke-width="2.5" stroke-opacity="{op2:.2f}"/>'
            )
        # Settling halo fades in softly (0.36 -> 0.78s)
        if t >= 0.36:
            hp = ease_out_cubic(clamp((t - 0.36) / 0.42))
            ring_g += (
                f'\n  <ellipse cx="{CX}" cy="{CY}" rx="60" ry="39" stroke="{GOLD}" '
                f'stroke-width="2" stroke-opacity="{0.42 * hp:.2f}" stroke-dasharray="6 6"/>'
                f'\n  <ellipse cx="{CX}" cy="{CY}" rx="52" ry="33" stroke="{EMERALD}" '
                f'stroke-width="1.5" stroke-opacity="{0.30 * hp:.2f}"/>'
            )

        # Sparks (0.14 -> 0.64s)
        spark_g = ""
        if t >= 0.14 and t <= 0.66:
            sp = clamp((t - 0.14) / 0.50)
            se = ease_out_cubic(sp)
            sop = clamp(sp / 0.15) if sp < 0.35 else clamp(1.0 - (sp - 0.35) / 0.65)
            els = []
            for deg, col, sz, kind in SPARKS:
                rad = math.radians(deg)
                dist_x = 50.0 + 38.0 * se
                dist_y = 30.0 + 24.0 * se
                px = CX + math.cos(rad) * dist_x
                py = CY + math.sin(rad) * dist_y + 6.0 * sp * sp
                if kind == "diamond":
                    els.append(
                        f'<rect x="{px - sz:.1f}" y="{py - sz:.1f}" width="{sz * 2:.1f}" height="{sz * 2:.1f}" '
                        f'rx="1.2" fill="{col}" opacity="{sop:.2f}" transform="rotate({deg + 45 + 70 * sp:.1f} {px:.1f} {py:.1f})"/>'
                    )
                else:
                    els.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{sz:.1f}" fill="{col}" opacity="{sop:.2f}"/>')
            spark_g = "\n  " + "\n  ".join(els)

    bg_el = f'\n  <rect width="{LW}" height="{LH}" fill="{PANEL}"/>' if include_bg else ""

    # Scale existing 120x90 sheep silhouette to 96x72 (0.8x) centered at (CX, CY)
    sheep_scale = 0.8 * sc
    sheep_g = f"""
  <g transform="translate({CX} {CY + ty:.1f}) rotate({rot:.2f}) scale({sheep_scale:.3f}) translate(-60 -45)">
    <path d="{SHEEP_BODY_PATH}" fill="{PANEL}" stroke="{GOLD}" stroke-width="4"/>
    <g fill="none" stroke="{IVORY}" stroke-width="4" stroke-linecap="round">
      <path d="{SHEEP_X_EYES}"/>
      <path d="{SHEEP_FROWN}"/>
    </g>
  </g>"""

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {LW} {LH}" width="{LW}" height="{LH}" fill="none">{bg_el}{ring_g}{spark_g}{sheep_g}
</svg>
"""


def build_context_html(vw, vh, sheep_svg_inline, subtitle_note):
    """Exact mobile viewport mockup matching RoomFrame.tsx + OddWoolStage.tsx."""
    compact = vh <= 700
    card_pad = "14px" if compact else "18px"
    gap = "10px" if compact else "12px"
    return f"""<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: {vw}px; height: {vh}px;
    background: {FELT}; color: {TEXT};
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
    display: flex; flex-direction: column;
    padding: 12px 16px 16px;
    gap: {gap};
    overflow: hidden;
    position: relative;
  }}
  /* Fixed sound toggle corner clearance (matches RoomFrame pr-14) */
  .sound-btn {{
    position: absolute; top: 12px; right: 16px;
    width: 48px; height: 48px; border-radius: 999px;
    background: {PANEL}; border: 1px solid {MUTED};
    display: grid; place-items: center; color: {IVORY}; font-size: 18px;
  }}
  .room-header {{ display: flex; align-items: center; gap: 8px; padding-right: 56px; }}
  .room-meta {{ flex: 1; }}
  .room-label {{ font-size: 11px; letter-spacing: 0.14em; color: {MUTED}; text-transform: uppercase; }}
  .room-code {{ font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 24px; font-weight: 700; letter-spacing: 0.25em; line-height: 1.05; }}
  .menu-btn {{
    width: 48px; height: 48px; border-radius: 999px;
    background: {PANEL}; border: 1px solid {MUTED};
    display: grid; place-items: center; color: {IVORY}; font-size: 20px;
  }}
  .phase-banner {{
    background: {PANEL}; border: 1px solid rgba(255,255,255,0.10);
    border-radius: 12px; padding: 12px;
  }}
  .phase-banner h2 {{ font-size: 18px; font-weight: 600; margin-bottom: 4px; }}
  .phase-banner p {{ font-size: 14px; color: {MUTED}; }}
  .reveal-card {{
    background: {PANEL};
    border: 1.5px solid rgba(245,158,11,0.55);
    border-radius: 16px;
    padding: {card_pad};
    text-align: center;
    display: grid;
    gap: 8px;
    justify-items: center;
    position: relative;
  }}
  .mascot-slot {{
    width: 220px; height: 126px;
    display: grid; place-items: center;
    position: relative;
    pointer-events: none;
  }}
  .mascot-slot svg {{ width: 220px; height: 132px; display: block; }}
  .verdict {{ font-size: 20px; font-weight: 700; line-height: 1.22; color: {TEXT}; }}
  .sheep-name {{ font-size: 14px; font-weight: 600; color: {GOLD}; }}
  .secret-line {{ font-size: 14px; color: {MUTED}; }}
  .secret-line strong {{ color: {TEXT}; font-weight: 700; }}
  .sub-tag {{
    display: inline-block; padding: 3px 9px; border-radius: 999px;
    background: rgba(16,185,129,0.14); border: 1px solid rgba(16,185,129,0.40);
    color: {EMERALD}; font-size: 11px; font-weight: 700; letter-spacing: 0.04em;
  }}
  .details-box {{
    background: {FELT}; border: 1px solid {MUTED};
    border-radius: 12px; padding: 0 12px; min-height: 48px;
    display: flex; align-items: center; justify-content: space-between;
    font-size: 15px; font-weight: 600;
  }}
  .ready-hint {{ text-align: center; font-size: 14px; color: {MUTED}; margin-top: 2px; }}
  .bottom-bar {{
    margin-top: auto;
    padding-top: 10px;
    display: flex; gap: 8px;
  }}
  .btn-primary {{
    flex: 1; min-height: 48px; border-radius: 12px;
    background: {IVORY}; color: {INK};
    font-size: 16px; font-weight: 700;
    display: grid; place-items: center;
  }}
  .note-strip {{
    text-align: center; font-size: 11px; color: {MUTED}; opacity: 0.85;
  }}
</style>
</head>
<body>
  <div class="sound-btn" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg></div>
  <div class="room-header">
    <div class="room-meta">
      <div class="room-label">Room</div>
      <div class="room-code">K9MP</div>
    </div>
    <div class="menu-btn" aria-hidden="true">&#9776;</div>
  </div>
  <div class="phase-banner">
    <h2>Round reveal</h2>
    <p>Round 1 of 3 &middot; 5 players</p>
  </div>
  <div class="reveal-card">
    <div class="mascot-slot">{sheep_svg_inline}</div>
    <span class="sub-tag">FINAL GUESS MISSED</span>
    <div class="verdict">The Flock caught the Black Sheep.</div>
    <div class="sheep-name">Black Sheep: Player 3</div>
    <div class="secret-line">Secret: <strong>Filter Coffee</strong></div>
  </div>
  <div class="details-box">
    <span>Votes &amp; scores</span>
    <span style="color:{MUTED};font-size:13px;">&#9656; Tap</span>
  </div>
  <div class="ready-hint">Ready for another round?</div>
  <div class="bottom-bar">
    <div class="btn-primary">Ready for next round</div>
  </div>
  <div class="note-strip">{subtitle_note}</div>
</body>
</html>
"""


def render_context_png(vw, vh, t_sec, out_path, note, reduced_motion=False):
    chrome = find_tool("CHROME_BIN", "chrome-headless-shell", "chromium", "google-chrome", "chrome")
    svg = render_scene_svg(t_sec, include_bg=False, reduced_motion=reduced_motion)
    html_path = os.path.join(WORK, f"ctx_{vw}x{vh}.html")
    open(html_path, "w").write(build_context_html(vw, vh, svg, note))
    subprocess.run(
        [
            chrome, "--headless", "--disable-gpu", "--no-sandbox",
            "--hide-scrollbars", f"--window-size={vw},{vh}",
            f"--screenshot={out_path}", f"file://{html_path}",
        ],
        capture_output=True, check=True,
    )


def build_preview_gif():
    """Render tight reveal-card GIF preview (transparent sheep + layers composited on #1C212E card)."""
    # 14 active frames @ 50ms (0.00 -> 0.65s) + 1 resting hold frame at 0.78s (800ms) = 15 frames, 1.50s total
    times = [i * 0.05 for i in range(14)] + [0.78]
    durations = [50] * 14 + [800]
    frames = []
    for idx, t in enumerate(times):
        svg_s = render_scene_svg(t, include_bg=True, reduced_motion=False)
        sp = os.path.join(WORK, f"caught_{idx:02d}.svg")
        open(sp, "w").write(svg_s)
        res = subprocess.run(
            [find_tool("RSVG_CONVERT", "rsvg-convert"), "-w", "330", "-h", "198", sp],
            capture_output=True, check=True,
        )
        im = Image.open(io.BytesIO(res.stdout)).convert("RGB")
        # Composite onto a compact reveal-verdict strip so GIF clearly shows verdict never hides!
        card = Image.new("RGB", (346, 286), (28, 33, 46))
        d = ImageDraw.Draw(card)
        d.rounded_rectangle((1, 1, 344, 284), radius=14, outline=(245, 158, 11), width=2)
        card.paste(im, (8, 4))
        try:
            fb = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 17)
            fr = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 13)
        except Exception:
            fb = ImageFont.load_default()
            fr = fb
        d.text((173, 212), "The Flock caught the Black Sheep.", fill=(248, 250, 252), font=fb, anchor="mm")
        d.text((173, 238), "Black Sheep: Player 3", fill=(245, 158, 11), font=fr, anchor="mm")
        d.text((173, 260), "Secret: Filter Coffee  |  Usable at t=0.00s", fill=(148, 163, 184), font=fr, anchor="mm")
        frames.append(card)

    # Save with optimize=False to keep exact encoded frame count & timing predictable, OR inspect after!
    gif_path = os.path.join(OUT, "odd-wool-caught-preview.gif")
    qframes = [f.quantize(colors=64, method=Image.Quantize.MEDIANCUT) for f in frames]
    qframes[0].save(
        gif_path,
        save_all=True,
        append_images=qframes[1:],
        duration=durations,
        loop=0,
        optimize=False,
    )
    # Verify actual encoded frames & total duration by re-reading the written GIF
    check = Image.open(gif_path)
    actual_n = getattr(check, "n_frames", 1)
    actual_durs = []
    for i in range(actual_n):
        check.seek(i)
        actual_durs.append(check.info.get("duration", 0))
    print(f"GIF verified: {gif_path} | bytes={os.path.getsize(gif_path)} | encoded_frames={actual_n} | total_ms={sum(actual_durs)} | per_frame={actual_durs}")

    # Build 5-beat storyboard PNG
    beats = [(0, "0.00s Start"), (3, "0.15s Caught jolt"), (6, "0.30s Peak burst"), (11, "0.55s Drift"), (14, "0.78s Settle / RM")]
    sb = Image.new("RGB", (1090, 260), (18, 21, 28))
    sd = ImageDraw.Draw(sb)
    sd.text((18, 12), "Odd Wool Caught Reveal - Existing BlackSheepMascot + Transparent Layers (0.78s active, 1x in app)", fill=(251, 248, 241))
    for i, (fi, lbl) in enumerate(beats):
        x = 18 + i * 212
        thumb = frames[fi].resize((198, 164), Image.Resampling.LANCZOS)
        sb.paste(thumb, (x, 42))
        sd.rounded_rectangle((x, 42, x + 198, 206), radius=10, outline=(245, 158, 11) if i == 4 else (55, 65, 81), width=2 if i == 4 else 1)
        sd.text((x + 6, 216), lbl, fill=(245, 158, 11) if i == 4 else (203, 213, 225))
        sd.text((x + 6, 236), "Reduced motion (frame 15/15)" if i == 4 else f"Source t={fi * 0.05:.2f}s (frame {min(fi + 1, 15)}/15)", fill=(148, 163, 184))
    sb.save(os.path.join(OUT, "odd-wool-caught-storyboard.png"), optimize=True)


def main():
    write_static_layers()
    render_context_png(
        375, 667, 0.28,
        os.path.join(OUT, "odd-wool-caught-375x667.png"),
        "375x667 context mockup at t=0.28s (peak burst) - controls usable at t=0.00s",
    )
    render_context_png(
        390, 844, 0.28,
        os.path.join(OUT, "odd-wool-caught-390x844.png"),
        "390x844 context mockup at t=0.28s (peak burst) - controls usable at t=0.00s",
    )
    render_context_png(
        390, 844, 0.78,
        os.path.join(OUT, "odd-wool-caught-390x844-reduced-motion.png"),
        "390x844 reduced-motion static state - no animation, controls usable immediately",
        reduced_motion=True,
    )
    build_preview_gif()
    print("Done generating revised Odd Wool caught reveal assets.")


if __name__ == "__main__":
    main()
