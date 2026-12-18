"""Low-poly, ingredient-specific models for the pharmacy drawer atlas.

Keep the index order aligned with Day.ts. Every mesh is made through obj,
box, or turn so build.py can bake it into the matching ingredient group.
"""
tilt = 46
sw, sh = 400, 320
center = 6
res = 4
offset = []

colors = (
    'f3e5c3', 'ed8123', 'fff3d7', 'd69a32', '9c1821', 'f4c9b0',
    'ffcc32', '3d9b47', 'db3c1e', 'f3e1b6', 'c72c5f', 'b52c29',
    '8f431f', 'f9db72', '75505f', 'd2a654', '32191b', 'fff1c4',
    'b17a3c', '4a692b', 'ff9f1c', '94602b', 'a46b2f', '354221',
    'e7b64b', 'c89b53', 'd6b47a', '64402d', '89502c', 'e6c56d',
)

def place(index, k, count, spread=10):
    angle = k * 2.399963 + index * .47
    radius = spread * 1.55 * ((k + .5) / count) ** .5
    return (X + radius * cos(angle), Y + radius * sin(angle))

def turn_colored(c, dark, x, y, z, points, sides=10, name='切片'):
    ob = turn(c, x, y, z, points, sides, name, False)
    ob.data.materials.append(mat(dark))
    for polygon in ob.data.polygons:
        if polygon.index != 1:
            polygon.material_index = 1
    return ob

def slice_mesh(x, y, z, radius, thickness, c, dark, seed=0, oval=1,
               roughness=.08, name='根片'):
    # Two shaped rings make a softly bevelled slice with a readable dark edge.
    count = 12
    verts = []
    for ring_z, ring_scale in ((0, .91), (thickness * .22, 1), (thickness, .88)):
        for j in range(count):
            angle = j * tau / count
            wobble = 1 + roughness * (sin(angle * 3 + seed) + .45 * cos(angle * 5 - seed))
            r = radius * ring_scale * wobble
            verts.append((cos(angle) * r * oval, sin(angle) * r, ring_z))
    faces = [tuple(reversed(range(count))), tuple(range(2 * count, 3 * count))]
    for ring in range(2):
        for j in range(count):
            a = ring * count + j
            b = ring * count + (j + 1) % count
            faces.append((a, b, b + count, a + count))
    ob = obj(name, dark, verts, faces, (x, y, z))
    ob.data.materials.append(mat(c))
    ob.data.polygons[1].material_index = 1
    ob.rotation_euler = (.28 * sin(seed), .35 * cos(seed), seed)
    return ob

def leaf_mesh(x, y, z, length, width, c, angle, serrated=False, thickness=.45):
    # A folded top and underside give leaves volume while staying inexpensive.
    if serrated:
        outline = [
            (0, 0), (-.22, .28), (-.39, .43), (-.28, .55),
            (-.34, .72), (-.18, .82), (0, 1), (.18, .82),
            (.34, .72), (.28, .55), (.39, .43), (.22, .28),
        ]
        verts = []
        for side in (1, -1):
            for px, py in outline:
                lx, ly = px * width, py * length
                verts.append((lx * cos(angle) - ly * sin(angle),
                              lx * sin(angle) + ly * cos(angle),
                              side * thickness * .5 + max(0, 1 - abs(px) * 2) * .55))
        faces = []
        for j in range(1, 11):
            faces.append((0, j, j + 1))
            faces.append((12, 12 + j + 1, 12 + j))
        for j in range(12):
            faces.append((j, (j + 1) % 12, 12 + (j + 1) % 12, 12 + j))
    else:
        profile = [(0, 0), (-.34, .32), (0, .35), (.34, .32),
                   (-.24, .68), (0, .70), (.24, .68), (0, 1)]
        verts = []
        for side in (1, -1):
            for px, py in profile:
                lx, ly = px * width, py * length
                verts.append((lx * cos(angle) - ly * sin(angle),
                              lx * sin(angle) + ly * cos(angle),
                              side * thickness * .5 + (1 - abs(px) * 2) * .5))
        faces = [
            (0, 1, 2), (0, 2, 3), (1, 4, 5), (1, 5, 2),
            (2, 5, 6), (2, 6, 3), (4, 7, 5), (5, 7, 6),
            (8, 10, 9), (8, 11, 10), (9, 10, 13), (9, 13, 12),
            (10, 11, 14), (10, 14, 13), (12, 13, 15), (13, 14, 15),
        ]
        # 2 and 5 lie inside the blade, not on its rim.
        rim = (0, 1, 4, 7, 6, 3)
        faces.extend((j, k, 8 + k, 8 + j) for j, k in zip(rim, rim[1:] + rim[:1]))
    return obj('叶片', c, verts, faces, (x, y, z))

def mint_leaf(x, y, z, angle, length, color, roll):
    # Cross sections run from one toothed edge over the pale rib to the other.
    # Close each section with a single lower vertex under the midrib.
    verts = [(0, 0, 0)]
    faces = []
    sections = ((.20, .29), (.39, .40), (.43, .31), (.62, .37),
                (.64, .26), (.81, .23), (.82, .14))
    for t, w in sections:
        h = 1.45 * sin(pi * t) + .9 * t
        rib = .36 * (1 - t)
        verts.extend([(t * length, -w * length, h - 2.3 * w),
                      (t * length, -rib, h), (t * length, rib, h),
                      (t * length, w * length, h - 2.3 * w),
                      (t * length, 0, h - .55)])
    tip = len(verts)
    verts.append((length, 0, .9))
    for j in range(5):
        a, d = 1 + j, 1 + (j + 1) % 5
        faces.append((0, a, d))
        for _ in range(len(sections) - 1):
            faces.append((a, a + 5, d + 5, d))
            a, d = a + 5, d + 5
        faces.append((a, tip, d))
    ob = obj('薄荷叶', color, verts, faces, (x, y, z))
    ob.rotation_euler = (roll, 0, angle)
    ob.data.materials.append(mat('a5d163'))
    for polygon in ob.data.polygons:
        if polygon.index // (len(sections) + 1) == 1:
            polygon.material_index = 1

def petal(x, y, z, length, width, c, angle, lift=.65, radial=0):
    # A shallow, thickened petal, pointing away from its flower centre.
    cx, cy = x + cos(angle) * radial, y + sin(angle) * radial
    points = [(-.5, 0, 0), (-.48, .48, lift * .45),
              (0, 1, lift), (.48, .48, lift * .45), (.5, 0, 0)]
    verts = []
    for side in (1, -1):
        for px, py, pz in points:
            lx, ly = px * width, py * length
            verts.append((lx * cos(angle) - ly * sin(angle),
                          lx * sin(angle) + ly * cos(angle), pz - (1 - side) * .18))
    faces = [(0, 1, 2), (0, 2, 4), (2, 3, 4),
             (5, 7, 6), (5, 9, 7), (7, 9, 8)]
    faces.extend((j, (j + 1) % 5, 5 + (j + 1) % 5, 5 + j) for j in range(5))
    return obj('花瓣', c, verts, faces, (cx, cy, z))

def curved_tube(x, y, z, path, radius, c, sides=6, name='条索'):
    verts = []
    for k, point in enumerate(path):
        before = path[max(0, k - 1)]
        after = path[min(len(path) - 1, k + 1)]
        dx, dy = after[0] - before[0], after[1] - before[1]
        length = max(.001, (dx * dx + dy * dy) ** .5)
        nx, ny = -dy / length, dx / length
        for j in range(sides):
            angle = j * tau / sides
            verts.append((point[0] + nx * radius * cos(angle),
                          point[1] + ny * radius * cos(angle),
                          point[2] + radius * sin(angle)))
    faces = []
    for k in range(len(path) - 1):
        for j in range(sides):
            a = k * sides + j
            b = k * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range((len(path) - 1) * sides, len(path) * sides)))
    return obj(name, c, verts, faces, (x, y, z))

def fruit(x, y, z, c, radius=4.5, tall=1, wrinkle=False, sides=10):
    if wrinkle:
        points = [(0, radius * .55), (.6, radius * .82), (1.8, radius),
                  (3.2, radius * .9), (4.2, radius * 1.03),
                  (5.1, radius * .85), (6.2, radius * .48)]
    else:
        points = [(0, radius * .45), (1, radius * .82),
                  (3.2, radius), (5.7, radius * .72), (6.2, radius * .35)]
    ob = turn(c, x, y, z, points, sides, '果实', True)
    ob.scale.z = tall
    return ob

def roll(x, y, z, c, seed, bark=False):
    verts = []
    faces = []
    for j in range(9):
        angle = j * .48 + seed
        for h in (0, 7 + sin(angle * 5) * 1.3):
            for radius in (3.3, 5.2):
                verts.append((radius * cos(angle), radius * sin(angle), h))
    for j in range(8):
        a = j * 4
        faces.extend([(a, a + 4, a + 6, a + 2),
                      (a + 1, a + 3, a + 7, a + 5),
                      (a + 2, a + 6, a + 7, a + 3)])
    ob = obj('卷皮', c, verts, faces, (x, y, z))
    ob.data.materials.append(mat('f8bd68' if not bark else 'c58a54'))
    for polygon in ob.data.polygons:
        polygon.material_index = int(polygon.index % 3 == 1)
    ob.rotation_euler = (.38 * sin(seed), .34, seed)
    ob.scale.y = .82 if bark else 1
    return ob

for i, c in enumerate(colors):
    group = str(i)
    X = (i % 6 - 2.5) * 66
    Y = (i // 6 - 2) * 88
    offset.append((X, Y))

    if i == 0:  # White peony root, round pale slices.
        for k in range(10):
            x, y = place(i, k, 10, 9)
            ob = slice_mesh(x, y, 2 + k % 3 * .35, 5.4, 1.55, c, '997455', k * .7, roughness=.035)
            ob.rotation_euler.x += .14

    elif i in (1, 12):  # Orange peel curls and cinnamon bark rolls.
        bark = i == 12
        for k in range(9):
            x, y = place(i, k, 9, 10)
            roll(x, y, 1 + k % 3 * .35, c, k * .54 + i, bark)

    elif i == 2:  # Porous, pale poria cubes.
        for k in range(10):
            x, y = place(i, k, 10, 10)
            ob = box(c, x, y, 4 + (k % 3) * .5, 7.5, 7, 7, .9, '茯苓丁')
            ob.rotation_euler = (.15 * sin(k), .17 * cos(k), k * 1.9)

    elif i == 3:  # Licorice, long, diagonally cut root segments.
        for k in range(9):
            x, y = place(i, k, 9, 9)
            ob = turn_colored(c, '77431f', x, y, 1, [(0, 2.4), (.5, 3.4), (7, 3.6), (8, 2.2)], 9, '甘草条段')
            ob.scale.x = 1.5
            ob.rotation_euler = (.4, .7, k * 1.91)
            for end in (0, 1):
                turn('e6bd78', x + (2.8 if end else -2.8) * cos(k * 1.91),
                     y + (2.8 if end else -2.8) * sin(k * 1.91), 1.1,
                     [(0, .7), (.12, .7)], 7, '切面')

    elif i == 4:  # Red jujubes, elongated with ribbed skin and a small stem.
        for k in range(7):
            x, y = place(i, k, 7, 9)
            ob = fruit(x, y, 1, c + 'w', 4.4, 1.55, True, 9)
            ob.rotation_euler = (.35, .3, k * 1.7)
            turn('5b251f', x, y, 10.2, [(0, 1.35), (.6, .9), (1.4, .25)], 7, '棗蒂')

    elif i == 5:  # Yam, broad oblique oval slices with muted skin.
        for k in range(10):
            x, y = place(i, k, 10, 10)
            ob = slice_mesh(x, y, 1 + k % 3 * .35, 5, 1.6, c, 'a6795d', k * .58, 1.48, .055, '山藥斜片')
            ob.rotation_euler.x += .42

    elif i == 6:  # Dense, many-petalled chrysanthemum heads.
        for k in range(7):
            x, y = place(i, k, 7, 9)
            z = 3 + (k % 3) * .55
            for layer in range(2):
                count = 10 if layer == 0 else 8
                for j in range(count):
                    a = tau * (j + .5 * layer) / count + k
                    petal(x, y, z + layer * .35, 4.6 - layer * .7, 1.35,
                          'f5a91b' if layer else c, a, .65, 1.1 + layer * .25)
            fruit(x, y, z + .45, 'e99a17', 1.65, .35, False, 8)

    elif i == 7:  # Mint sprigs with opposite, pointed pairs of leaves.
        for k, (sx, sy, dx, dy, color) in enumerate((
                (-3, -10, -8, 12, '308647'), (2, -11, 9, 13, '4b9f3d'),
                (1, -7, -6, 16, c), (-2, -12, 7, 16, '53ad45'))):
            stem = [(0, 0, 0), (.39 * dx, .39 * dy, 1 + k), (dx, dy, 2 + k)]
            curved_tube(X + sx, Y + sy, 1, stem, .52, '709c3f', 6, '薄荷茎')
            for level, (px, py, pz) in enumerate(stem[1:]):
                for side in (-1, 1):
                    angle = math.atan2(dy, dx) + side * (1.27 - .38 * level)
                    mint_leaf(X + sx + px, Y + sy + py, 1 + pz, angle,
                              11.5 - level * 2 + side * .55, color, .19 * side)

    elif i == 8:  # Goji berries, smaller and brighter than jujubes.
        for k in range(12):
            x, y = place(i, k, 12, 9)
            ob = fruit(x, y, 1, c + 'g', 2.6, 1.5, False, 8)
            ob.rotation_euler = (.4, .6, k * 2.21)

    elif i == 9:  # Lotus seeds, plump oval seeds with a single germ mark.
        for k in range(12):
            x, y = place(i, k, 12, 10)
            ob = fruit(x, y, 1, c, 3.3, .8, False, 9)
            ob.scale.x = 1.22
            ob.rotation_euler = (.42, .45, k * 1.93)
            turn('713c23', x + 1.5, y, 3.9, [(0, .55), (.22, .58)], 7, '蓮子胚芽')

    elif i == 10:  # Rose buds with upright inner petals and open outer petals.
        for k in range(6):
            x, y = place(i, k, 6, 8)
            z = 2.5 + (k % 2) * .55
            for layer, count, length, width, lift, radial in (
                (0, 5, 3.4, 2.8, .65, 2.0),
                (1, 5, 4.8, 3.2, .55, 2.8),
                (2, 3, 2.9, 2.1, 2.7, .35),
            ):
                for j in range(count):
                    a = tau * (j + layer * .37) / count + k
                    petal(x, y, z + layer * .18, length, width,
                          'a61d4a' if layer == 0 else c, a, lift, radial)
            fruit(x, y, z + 1.5, '9a1e42', 1.1, .45, False, 7)

    elif i == 11:  # Hawthorn, red rounds with small visible seed cavities.
        for k in range(10):
            x, y = place(i, k, 10, 9)
            z = 1 + k % 3 * .35
            slice_mesh(x, y, z, 5, 1.4, c, '681f1b', k * .73, roughness=.045, name='山楂红片')
            for seed in range(3):
                a = seed * tau / 3 + k * .62
                sx, sy = x + 2.2 * cos(a), y + 2.2 * sin(a)
                turn('451c17', sx, sy, z + 1.42, [(0, .38), (.11, .32)], 6, '山楂籽孔')

    elif i == 13:  # Paired, slender honeysuckle flower buds.
        for k in range(7):
            x, y = place(i, k, 7, 9)
            for side in (-1, 1):
                bx, by = x + side * 1.5, y + side * .65
                ob = turn(c, bx, by, 1.5, [(0, .55), (1, 1.15), (6, 1.35),
                                               (10, .95), (11.2, .25)], 7, '金銀花蕾')
                ob.rotation_euler = (.2, side * .32, k * 2.1 + side * .22)
                turn('759348', bx, by, 1.25, [(0, .5), (1, .42)], 6, '花蕾萼')

    elif i == 14:  # Purple perilla leaves with broad, serrated edges.
        for k in range(9):
            x, y = place(i, k, 9, 10)
            ob = leaf_mesh(x, y, 1 + k % 3 * .6, 10, 5.8, c,
                           k * 1.93, True, .75)
            ob.rotation_euler.x = .22 * sin(k)

    elif i == 15:  # Ophiopogon tubers, distinctly tapered at both ends.
        for k in range(12):
            x, y = place(i, k, 12, 10)
            ob = turn(c, x, y, 1, [(0, .45), (1.3, 2.5), (3.5, 3.15),
                                    (6.2, 2.3), (8.7, .45)], 9, '麥冬纺錘')
            ob.rotation_euler = (.3, .4, k * 1.87)

    elif i == 16:  # Dark, round smoked plums with a wrinkled silhouette.
        for k in range(8):
            x, y = place(i, k, 8, 9)
            ob = fruit(x, y, 1, c + 'w', 4.5, 1.04, True, 9)
            ob.rotation_euler = (.35, .3, k * 2.0)
            turn('241516', x, y, 6.9, [(0, 1.2), (.4, .7), (.9, .18)], 7, '烏梅蒂')

    elif i == 17:  # Lily bulb scales, thick ivory curved flakes in a cluster.
        for k in range(10):
            x, y = place(i, k, 10, 8)
            angle = k * 2.399963
            ob = leaf_mesh(x, y, 1 + (k % 4) * .55, 7, 4.3, c,
                           angle, False, 1.15)
            ob.rotation_euler.x = .45 * sin(angle)

    elif i == 18:  # Almond kernels, flattened teardrop profiles.
        for k in range(12):
            x, y = place(i, k, 12, 10)
            ob = turn(c, x, y, 1, [(0, .45), (.4, 1.8), (1.1, 3.2),
                                    (2.3, 2.55), (3.2, 1.3), (3.6, .2)], 8, '杏仁瓣')
            ob.scale.x = 1.45
            ob.scale.z = .62
            ob.rotation_euler = (.4, .4, k * 2.07)

    elif i == 19:  # Broad mulberry leaves with toothed edges.
        for k in range(8):
            x, y = place(i, k, 8, 9)
            ob = leaf_mesh(x, y, 1 + k % 3 * .65, 12, 7.4, c,
                           k * 2.27, True, .8)
            ob.rotation_euler.x = .22 * cos(k)

    elif i == 20:  # Osmanthus, a cluster of many tiny four-petal flowers.
        for k in range(16):
            x, y = place(i, k, 16, 11)
            z = 2 + k % 3 * .32
            for j in range(4):
                a = j * tau / 4 + k * .31
                petal(x, y, z, 2.65, 1.25, c, a, .32, .6)
            fruit(x, y, z + .18, 'd57817', .9, .35, False, 7)

    elif i == 21:  # Codonopsis root cylinders with pale cut ends and rings.
        for k in range(8):
            x, y = place(i, k, 8, 9)
            a = k * 2.399963
            ob = turn_colored(c, '674426', x, y, 1,
                              [(0, 2.2), (.5, 3.3), (5.8, 3.15), (6.6, 2.35)], 9, '黨參段')
            ob.scale.x = 1.22
            ob.rotation_euler = (.55, .65, a)
            for q in (-1, 1):
                turn('d6b77d', x + q * 3 * cos(a), y + q * 3 * sin(a), 1.4,
                     [(0, .85), (.16, .85)], 8, '黨參切面')
            turn('7d4b2e', x, y, 6.95, [(0, 3.22), (.18, 3.08)], 9, '年輪')

    elif i == 22:  # Longan, warm brown round fruits with a crown stem.
        for k in range(8):
            x, y = place(i, k, 8, 9)
            fruit(x, y, 1, c + 'g', 4.4, 1, False, 9)
            turn('74451f', x, y, 6.35, [(0, 1.35), (.7, 1.05), (1.5, .32)], 7, '龍眼果蒂')

    elif i == 23:  # Twisted tea-leaf strips, curled into dark green strands.
        for k in range(14):
            x, y = place(i, k, 14, 10)
            path = [(-4.6, -2.1, 0), (-2.4, 1.7, 1.2),
                    (.1, -1.2, 2.1), (2.3, 2.0, 3.1), (4.5, -.4, 3.7)]
            ob = curved_tube(x, y, 1 + (k % 3) * .3, path, 1.0, c, 6, '茶葉條索')
            ob.rotation_euler.z = k * 1.17

    elif i == 24:  # Ginger rhizomes, branching knuckles with pale cut ends.
        for k in range(8):
            x, y = place(i, k, 8, 8)
            angle = k * 2.399963
            for branch, (dx, dy, scale, yaw) in enumerate(((0, 0, 1, 0),
                                                           (3.5, 1.3, .72, .62),
                                                           (-3, 1.5, .64, -.58))):
                bx, by = x + dx * cos(angle) - dy * sin(angle), y + dx * sin(angle) + dy * cos(angle)
                ob = turn_colored(c, '9d702e', bx, by, 1 + branch * .35,
                                  [(0, 2), (.7, 3.2), (4.2, 3.5), (6, 2.7), (7.3, 1.3)], 8, '薑塊')
                ob.scale.x = scale
                ob.rotation_euler = (.45 + yaw, .6, angle + yaw)
            turn('f3d984', x + 5 * cos(angle), y + 5 * sin(angle), 1.4,
                 [(0, 1), (.15, 1)], 7, '薑塊切面')

    elif i == 25:  # Angelica, thin irregular slices with a fibrous edge.
        for k in range(10):
            x, y = place(i, k, 10, 9)
            ob = slice_mesh(x, y, 1 + k % 3 * .3, 5, 1.1, c, '775431', k * .91,
                            1.15, .22, '當歸不規則片')
            ob.rotation_euler.x += .38
            for j in range(2):
                a = j * pi + k * .73
                curved_tube(x, y, 2.15, [(0, 0, 0), (1.8 * cos(a), 1.8 * sin(a), .5),
                                          (3.1 * cos(a + .3), 3.1 * sin(a + .3), .25)],
                            .22, 'd5b77b', 4, '當歸纖維')

    elif i == 26:  # Atractylodes, chunky golden-brown angular cut tubers.
        for k in range(9):
            x, y = place(i, k, 9, 10)
            size = 6.2 + (k % 3) * .7
            ob = box(c, x, y, 3.5 + k % 3 * .3, size, size * .86, size * .76, .7, '白術塊')
            ob.rotation_euler = (.3 * sin(k), .25 * cos(k), k * 1.7)

    elif i == 27:  # Polygonal, thick dark-yellow polygala root slices.
        for k in range(10):
            x, y = place(i, k, 10, 9)
            ob = slice_mesh(x, y, 1 + k % 3 * .45, 5.2, 2.5, c, '3f2b24', k * .8,
                            .92, .19, '黃精厚片')
            ob.rotation_euler.x += .3
            turn('896440', x, y, 3.45 + k % 3 * .45,
                 [(0, 1.25), (.18, 1.25)], 8, '黃精芯')

    elif i == 28:  # Coarse, uneven atractylodes root chips.
        for k in range(10):
            x, y = place(i, k, 10, 9)
            ob = slice_mesh(x, y, 1 + k % 3 * .3, 5.1, 1.9, c, '57331f', k * .88,
                            1.1, .3, '蒼術粗片')
            ob.rotation_euler.x += .48

    elif i == 29:  # Astragalus, pale yellow long slanted root slices.
        for k in range(10):
            x, y = place(i, k, 10, 10)
            ob = slice_mesh(x, y, 1 + k % 3 * .35, 4.8, 1.35, c, '92713e', k * .59,
                            1.65, .08, '黃芪長片')
            ob.rotation_euler.x += .35
