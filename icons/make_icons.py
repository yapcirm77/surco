"""Genera los iconos PNG de Surco a partir del diseno vectorial del logo.

El motivo es una bici-azada abriendo un surco en un terreno. La composicion
coincide con icons/logo.svg y se dibuja con supermuestreo para suavizar bordes.

Uso: python make_icons.py
Requiere Pillow.
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent
SS = 4

BG = (111, 159, 189, 255)
CREAM = (244, 239, 224, 255)
AMBER = (224, 177, 90, 255)
SOIL_TOP = (139, 82, 52, 255)
SOIL_MID = (165, 100, 62, 255)
SOIL_DEEP = (113, 61, 40, 255)
FURROW = (58, 35, 23, 255)


def cubic(p0, p1, p2, p3, steps=48):
    points = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1 - t
        x = mt ** 3 * p0[0] + 3 * mt ** 2 * t * p1[0] + 3 * mt * t ** 2 * p2[0] + t ** 3 * p3[0]
        y = mt ** 3 * p0[1] + 3 * mt ** 2 * t * p1[1] + 3 * mt * t ** 2 * p2[1] + t ** 3 * p3[1]
        points.append((x, y))
    return points


def curve_two_segments(start, c1, c2, middle, c3, c4, end):
    first = cubic(start, c1, c2, middle)
    second = cubic(middle, c3, c4, end)
    return first + second[1:]


def draw_icon(size):
    big = size * SS
    image = Image.new("RGBA", (big, big), BG)
    draw = ImageDraw.Draw(image)
    unit = (size / 512.0) * SS
    center = big / 2

    def point(x, y):
        return (center + (x - 256) * unit, center + (y - 256) * unit)

    def pts(points):
        return [point(x, y) for x, y in points]

    def stroke(points, fill, width):
        w = max(1, round(width * unit))
        draw.line(pts(points), fill=fill, width=w, joint="curve")
        radius = w / 2
        for x, y in (points[0], points[-1]):
            px, py = point(x, y)
            draw.ellipse((px - radius, py - radius, px + radius, py + radius), fill=fill)

    def line(points, fill, width):
        w = max(1, round(width * unit))
        draw.line(pts(points), fill=fill, width=w, joint="curve")

    def band(top, fill):
        polygon = top + [(512, 512), (0, 512)]
        draw.polygon(pts(polygon), fill=fill)

    def translucent_curve(points, alpha, width):
        overlay = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        overlay_draw = ImageDraw.Draw(overlay)
        w = max(1, round(width * unit))
        overlay_draw.line(pts(points), fill=(244, 239, 224, round(255 * alpha)), width=w, joint="curve")
        image.alpha_composite(overlay)

    # Terreno y bandas de tierra.
    field_one = curve_two_segments(
        (0, 298), (96, 272), (176, 282), (256, 300), (340, 319), (432, 300), (512, 276)
    )
    field_two = curve_two_segments(
        (0, 356), (110, 330), (190, 340), (256, 350), (336, 362), (432, 348), (512, 326)
    )
    field_three = curve_two_segments(
        (0, 426), (120, 402), (198, 410), (256, 418), (332, 428), (432, 414), (512, 394)
    )
    band(field_one, SOIL_TOP)
    band(field_two, SOIL_MID)
    band(field_three, SOIL_DEEP)

    # Surcos de fondo, muy rebajados para no competir con la herramienta.
    translucent_curve(curve_two_segments(
        (0, 374), (96, 350), (184, 358), (258, 370), (338, 382), (430, 370), (512, 350)
    ), 0.34, 7)
    translucent_curve(curve_two_segments(
        (0, 398), (104, 374), (188, 382), (258, 392), (338, 404), (430, 392), (512, 372)
    ), 0.26, 7)
    translucent_curve(curve_two_segments(
        (0, 466), (124, 442), (200, 450), (256, 458), (330, 468), (430, 454), (512, 436)
    ), 0.18, 7)

    # Rueda, chasis y manillar de la bici-azada.
    wheel_center = point(172, 314)
    wheel_radius = 88 * unit
    draw.ellipse(
        (wheel_center[0] - wheel_radius, wheel_center[1] - wheel_radius,
         wheel_center[0] + wheel_radius, wheel_center[1] + wheel_radius),
        outline=CREAM,
        width=max(1, round(17 * unit)),
    )
    line([(172, 226), (172, 402)], CREAM, 6)
    line([(84, 314), (260, 314)], CREAM, 6)
    line([(110, 252), (234, 376)], CREAM, 6)
    line([(234, 252), (110, 376)], CREAM, 6)
    hub_radius = 13 * unit
    draw.ellipse(
        (wheel_center[0] - hub_radius, wheel_center[1] - hub_radius,
         wheel_center[0] + hub_radius, wheel_center[1] + hub_radius),
        fill=AMBER,
        outline=CREAM,
        width=max(1, round(6 * unit)),
    )
    stroke([(172, 314), (408, 178)], CREAM, 13)
    stroke([(420, 166), (450, 190)], AMBER, 11)
    stroke([(398, 182), (438, 214)], AMBER, 11)

    # Azada: brazo y hoja ancha.
    stroke([(302, 234), (302, 388)], CREAM, 12)
    blade = [(274, 386), (302, 377), (330, 386), (321, 420), (302, 430), (283, 420)]
    draw.polygon(pts(blade), fill=AMBER)

    # Surco abierto: una sombra oscura y un lomo de tierra claro.
    stroke(cubic((306, 423), (346, 438), (400, 432), (512, 408)), FURROW, 20)
    translucent_curve(cubic((330, 440), (378, 448), (430, 438), (512, 422)), 0.25, 6)

    return image.resize((size, size), Image.LANCZOS)


def main():
    outputs = [
        ("icon-512.png", 512),
        ("icon-192.png", 192),
        ("apple-touch-icon.png", 180),
        ("maskable-512.png", 512),
    ]
    for name, size in outputs:
        icon = draw_icon(size)
        icon.save(OUT_DIR / name, format="PNG", optimize=True)
        print(f"Generado {name} ({size}x{size})")


if __name__ == "__main__":
    main()
