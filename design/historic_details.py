"""Lamp clusters, end panels, cooling openings and aero hardware."""

from historic_mesh import (
    X,
    Y,
    Z,
    box,
    cylinder,
    disc,
    grid,
    label,
    lerp,
    line,
    sample,
    sheet,
    sides,
)
from historic_trim import spotlight


def stratos(c):
    p = c.front
    for s in sides:
        # Flush pop-up headlamp lids on the pronounced front haunches.
        line(
            "Retractable lamp shut",
            c.black,
            [
                c.bonnet(s * u, y, 0.005)
                for u, y in [
                    (0.626, p - 0.441),
                    (0.916, p - 0.429),
                    (0.964, p - 0.324),
                    (0.955, p - 0.205),
                    (0.628, p - 0.228),
                    (0.626, p - 0.441),
                ]
            ],
            0.0035,
        )
        for k in range(5):
            y = p - 0.512 - k * 0.042
            line(
                "Fender relief",
                c.black,
                [c.bonnet(s * u, y, 0.004) for u in sample(0.592, 0.901, 6)],
                0.009,
                5,
            )
        y = p - 0.014
        box("Indicator surround", c.black, (s * 0.562, y, 0.398), (0.247, 0.042, 0.085), 0.012)
        box("Indicator", c.yellow, (s * 0.633, y + 0.023, 0.398), (0.078, 0.016, 0.063), 0.008)
        box("Driving lamp", c.lens, (s * 0.517, y + 0.023, 0.398), (0.132, 0.019, 0.063), 0.008)
        # Rear engine cooling ducts along the flying buttresses.
        a = c.ay + 0.037
        sheet(
            "Sail panel",
            c.paint,
            [
                (s * 0.513, a, 1.052),
                (s * 0.598, -0.847, 0.935),
                (s * 0.679, -1.519, 0.800),
                (s * 0.682, -0.719, 0.771),
            ],
            depth=(s * 0.036, 0, 0),
        )
        sheet(
            "Quarter air intake",
            c.black,
            [(s * 0.575, -0.684, 0.924), (s * 0.649, -1.149, 0.836), (s * 0.682, -0.762, 0.811)],
            depth=(s * 0.018, 0, 0),
        )
        # Round tail-light bezels, with separate amber and red lenses.
        y = c.rear - 0.018
        x = s * 0.581
        disc("Rear bezel", c.black, (x, y, 0.653), 0.106, 0.054, -Y, 24)
        disc("Rear chrome rim", c.chrome, (x, y - 0.029, 0.653), 0.095, 0.015, -Y, 24)
        disc("Tail lamp", c.red, (x, y - 0.041, 0.653), 0.086, 0.014, -Y, 24)
        disc("Direction lamp", c.yellow, (x, y - 0.052, 0.653), 0.046, 0.012, -Y, 20)
        for x in [0.130, 0.203]:
            cylinder(
                "Megaphone",
                c.chrome,
                (x * s, y + 0.161, 0.285),
                (x * s, y - 0.109, 0.257),
                0.026,
                12,
                0.035,
            )
            disc("Tail pipe bore", c.black, (x * s, y - 0.110, 0.257), 0.029, 0.006, Y, 12)
        for k in range(5):
            box(
                "Engine outlet",
                c.black,
                (s * 0.359, c.rear - 0.029, 0.435 + k * 0.033),
                (0.202, 0.021, 0.015),
                0.005,
            )
    for k in range(8):
        y = lerp(-1.442, -0.838, k / 7)
        z = c.height(y) + 0.026
        box("Engine louvre", c.black, (0, y, z), (1.091, 0.081, 0.017), 0.006, (-0.276, 0, 0))
    line("Roof spoiler", c.black, [c.canopy(u, 0.020, 0.001) for u in sample(-1, 1, 15)], 0.019)
    box(
        "Roof aerofoil",
        c.black,
        (0, c.ay - 0.022, c.az + 0.031),
        (1.127, 0.106, 0.043),
        0.011,
        (-0.209, 0, 0),
    )
    # A single broad ducktail spans the short rear deck.
    grid(
        "Ducktail",
        c.black,
        [
            [
                (u * 0.798, c.rear + 0.081 - t * 0.116, 0.814 + t * 0.101 - 0.021 * u * u)
                for u in sample(-1, 1, 18)
            ]
            for t in (0, 1)
        ],
        -Y + Z,
    )
    box("Spoiler trailing edge", c.black, (0, c.rear - 0.035, 0.911), (1.599, 0.026, 0.018), 0.006)
    # Full rally lamp pod. The two central reflectors sit slightly higher.
    box("Lamp pod", c.paint, (0, p - 0.011, 0.546), (0.907, 0.232, 0.207), 0.068)
    for i in (-3, -1, 1, 3):
        spotlight(c, (i * 0.111, p + 0.124, 0.571 if abs(i) == 1 else 0.542), Y, 0.106)
    box("Radiator", c.black, (0, p + 0.015, 0.316), (0.817, 0.05, 0.208), 0.025)
    for k in range(6):
        box("Radiator slat", c.gray, (0, p + 0.043, 0.238 + k * 0.031), (0.784, 0.005, 0.006))
    box("Rubber chin spoiler", c.black, (0, p + 0.016, 0.192), (1.39, 0.112, 0.069), 0.013)
    box("Rear valance", c.black, (0, c.rear - 0.015, 0.341), (1.411, 0.075, 0.132), 0.012)
    box("Rear number plate", c.white, (0, c.rear - 0.035, 0.578), (0.444, 0.032, 0.124), 0.012)
    label("TO  N  41614", c.black, (0, c.rear - 0.056, 0.578), 0.387, 0.077, X, Z)


def details(c):
    if c.slug == "stratos":
        stratos(c)
    elif c.slug in ("037", "205", "rs200", "s4"):
        from historic_group_b import group_b

        group_b(c)
    elif c.curve:
        from historic_wrc import modern

        modern(c)
    else:
        from historic_group_a import group_a

        group_a(c)
