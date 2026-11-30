#!/usr/bin/env python3
"""Pines del mapa (paper-voyager/world-map.json, `pts`): chequeo de distancias y de orden geográfico.

Uso:
  python3 scripts/pines-mapa.py                 # chequeo: pares de pines a menos de --min unidades y vecinos con el orden N/S/E/O al revés
  python3 scripts/pines-mapa.py --min 50        # (por defecto 50; ver abajo)
  python3 scripts/pines-mapa.py --mar          # además lista los pines cuyo centro cae en el mar (fuera de `land`) y la tierra más cercana
                                                # de su mismo pedazo de tierra (las islas chicas que no están en el dibujo se dejan)
  python3 scripts/pines-mapa.py --reacomodar    # recalcula TODOS los pines y los escribe en world-map.json (necesita scipy)

Escala: en el teléfono (390×844) el mapa se dibuja a ~0.8 px por unidad y el pin mide 28 px × 1.2 = ~34 px (los pines no crecen
con el zoom: se contra-escalan). Con 50 unidades entre centros quedan ~40 px: ningún pin tapa a otro, ni siquiera sin zoom.

Orden geográfico: la ubicación real de cada destino es su (lat, lon) de GEO en viaje.js proyectada como el dibujo de tierra
(x lineal en la longitud, y de Miller en la latitud; ajustada sobre el mapa). Dos pines vecinos (a menos de 110 unidades) tienen el orden
"al revés" si uno está al norte/sur/este/oeste del otro en la realidad (diferencia ≥ 4 unidades y no despreciable frente a la del
otro eje) y en el mapa queda del lado contrario.

--reacomodar minimiza cuánto se mueve cada pin de su ubicación real (y cuánto se mete en el mar más allá de donde está la ciudad) con estas condiciones: ningún par a menos de 52 unidades;
entre vecinos, el orden N/S/E/O respetado y la dirección de uno a otro a menos de 45° de la real. Sale con código 1 si el chequeo falla.
"""
import argparse, json, math, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPA = os.path.join(RAIZ, 'paper-voyager/world-map.json')
CX, CY = (3.5015, 649.18), (-4.0208, 336.19)  # proyección del dibujo de tierra (ajustada con los pines viejos que estaban en su lugar)
VECINO, SIGNIF, RAZON = 110, 4, .35


def miller(lat):
    return 1.25 * math.degrees(math.log(math.tan(math.pi / 4 + .4 * math.radians(lat))))


def proy(lat, lon):
    return [CX[0] * lon + CX[1], CY[0] * miller(lat) + CY[1]]


def datos():
    src = open(os.path.join(RAIZ, 'paper-voyager/destinos.js'), encoding='utf8').read()
    t = src[src.index('const TABLA = ['):]
    t = t[:t.index('\n];')]
    nombres = [m.group(1) or m.group(2) or m.group(3) for m in re.finditer(r"^\s*(?:\['[^']*', '([^']+)'|fila\(FICHAS\['([^']+)'\]\)|fila\(FICHAS\[\"([^\"]+)\"\]\))", t, re.M)]
    v = open(os.path.join(RAIZ, 'paper-voyager/viaje.js'), encoding='utf8').read()
    g = v[v.index('const GEO = ['):]
    g = g[:g.index('\n];')]
    geo = [(float(a), float(b)) for a, b in re.findall(r"\[(-?[\d.]+), (-?[\d.]+), '", g)]
    mapa = json.load(open(MAPA, encoding='utf8'))
    assert len(nombres) == len(geo) == len(mapa['pts']), (len(nombres), len(geo), len(mapa['pts']))
    return nombres, [proy(*x) for x in geo], mapa


def dist(a, b, W):
    dx = abs(a[0] - b[0])
    return math.hypot(min(dx, W - dx), a[1] - b[1])  # el mapa se repite de costado: el borde derecho sigue en el izquierdo


def chequear(nombres, T, pts, W, minimo):
    n = len(pts)
    cerca, alreves = [], []
    for i in range(n):
        for j in range(i + 1, n):
            d = dist(pts[i], pts[j], W)
            if d < minimo:
                cerca.append((d, i, j))
            if d < VECINO:
                for ax, nom in ((1, ('norte', 'sur')), (0, ('este', 'oeste'))):
                    dt, dz = T[i][ax] - T[j][ax], pts[i][ax] - pts[j][ax]
                    if ax == 1:
                        dt, dz = -dt, -dz  # y crece hacia el sur
                    if abs(dt) >= SIGNIF and abs(dt) >= RAZON * abs(T[i][1 - ax] - T[j][1 - ax]) and dt * dz < 0:
                        alreves.append(f"{nombres[i]} está al {nom[0] if dt > 0 else nom[1]} de {nombres[j]}, en el mapa al {nom[1] if dt > 0 else nom[0]}")
    dmin = min((dist(pts[i], pts[j], W), i, j) for i in range(n) for j in range(i + 1, n))
    print(f"{n} pines · distancia mínima {dmin[0]:.1f} ({nombres[dmin[1]]} – {nombres[dmin[2]]}) · mínimo pedido {minimo:g}")
    print(f"\nPares a menos de {minimo:g} unidades: {len(cerca)}")
    for d, i, j in sorted(cerca):
        print(f"  {d:5.1f}  {i:2d} {nombres[i]} – {j:2d} {nombres[j]}")
    print(f"\nVecinos con el orden N/S/E/O al revés: {len(alreves)}")
    for x in alreves:
        print('  ' + x)
    lejos = sorted(((math.hypot(pts[i][0] - T[i][0], pts[i][1] - T[i][1]), i) for i in range(n)), reverse=True)
    print(f"\nCorrimiento respecto de la ubicación real: medio {sum(d for d, _ in lejos) / n:.1f}, mayores: "
          + ', '.join(f"{nombres[i]} {d:.0f}" for d, i in lejos[:6]))
    return not cerca and not alreves


def mar(land, W, H):
    """Distancia (en unidades del mapa) de cada punto a la tierra más cercana: 0 sobre tierra."""
    import numpy as np
    from PIL import Image, ImageChops, ImageDraw
    from scipy.ndimage import distance_transform_edt
    m = Image.new('1', (W, H), 0)
    for anillo in re.findall(r'M([^MZ]+)Z?', land):  # cada contorno, par-impar (los lagos quedan como agua)
        xy = [tuple(map(float, q.split(','))) for q in re.split(r'L', anillo.strip()) if q.strip()]
        if len(xy) > 2:
            capa = Image.new('1', (W, H), 0)
            ImageDraw.Draw(capa).polygon(xy, fill=1)
            m = ImageChops.logical_xor(m, capa)
    return distance_transform_edt(~np.asarray(m, bool))


def tierra(land, W, H):
    """Máscara booleana (H×W) de la tierra del dibujo (par-impar: los lagos quedan como agua)."""
    import numpy as np
    from PIL import Image, ImageChops, ImageDraw
    m = Image.new('1', (W, H), 0)
    for anillo in re.findall(r'M([^MZ]+)Z?', land):
        xy = [tuple(map(float, q.split(','))) for q in re.split(r'L', anillo.strip()) if q.strip()]
        if len(xy) > 2:
            capa = Image.new('1', (W, H), 0)
            ImageDraw.Draw(capa).polygon(xy, fill=1)
            m = ImageChops.logical_xor(m, capa)
    return np.asarray(m, bool)


def en_el_mar(nombres, pts, mapa, T=None, adentro=3):
    """Lista los pines cuyo centro cae en el mar (fuera del polígono `land`) y, para cada uno, el punto de tierra más cercano metido
    `adentro` unidades: el movimiento mínimo para que el centro quede sobre tierra. Con T (ubicaciones reales), la tierra buscada es la
    del MISMO pedazo de tierra donde está la ciudad de verdad (si no, Hoi An terminaría en Filipinas). Las islas chicas que no están en
    el dibujo (Isla de Pascua, Phi Phi, Zanzíbar…) también aparecen: esas se dejan donde están."""
    import numpy as np
    from scipy.ndimage import distance_transform_edt, label
    W, H = mapa['W'], mapa['H']
    m = tierra(mapa['land'], W, H)
    d_mar, (iy, ix) = distance_transform_edt(~m, return_indices=True)  # en el mar: distancia e índice de la tierra más cercana
    d_tie = distance_transform_edt(m)                                    # en tierra: cuánto adentro está cada punto
    comp, _ = label(m)
    ys, xs = np.nonzero(d_tie >= adentro)
    fuera = []
    for i, (x, y) in enumerate(pts):
        xi, yi = int(round(x)) % W, min(H - 1, max(0, int(round(y))))
        if m[yi, xi]:
            continue
        if T is not None:  # pedazo de tierra de la ciudad real
            rx, ry = int(round(T[i][0])) % W, min(H - 1, max(0, int(round(T[i][1]))))
            c = comp[ry, rx] if m[ry, rx] else comp[iy[ry, rx], ix[ry, rx]]
        else:
            c = comp[iy[yi, xi], ix[yi, xi]]
        sel = comp[ys, xs] == c
        if sel.any():
            k = np.argmin((xs[sel] - x) ** 2 + (ys[sel] - y) ** 2)
            best = [float(xs[sel][k]), float(ys[sel][k])]
        else:
            best = [float(ix[yi, xi]), float(iy[yi, xi])]
        fuera.append((i, nombres[i], [x, y], round(float(d_mar[yi, xi]), 1), best))
    return fuera


def reacomodar(T, W, H, land, dmin=52, cos=.71, razon=RAZON, vecino0=100, kmar=2):
    import numpy as np
    from scipy.optimize import minimize
    T = np.array(T)
    n = len(T)
    # al mar, no: un pin que la separación empuja fuera de la costa paga por cada unidad de agua de más (respecto de su lugar real)
    D = mar(land, W, H)
    gy, gx = np.gradient(D)
    def campo(A, z):
        Z = z.reshape(-1, 2)
        x, y = np.clip(Z[:, 0], 0, W - 1.001), np.clip(Z[:, 1], 0, H - 1.001)
        x0, y0 = x.astype(int), y.astype(int)
        fx, fy = x - x0, y - y0
        return (A[y0, x0] * (1 - fx) * (1 - fy) + A[y0, x0 + 1] * fx * (1 - fy) + A[y0 + 1, x0] * (1 - fx) * fy + A[y0 + 1, x0 + 1] * fx * fy)
    D0 = campo(D, T.ravel())
    P = T.copy()
    for _ in range(3000):  # relajación por fuerzas desde la ubicación real (punto de partida)
        F = np.zeros_like(P)
        for i in range(n):
            d = P[i] - P
            r = np.hypot(d[:, 0], d[:, 1])
            r[i] = 1e9
            m = r < dmin
            if m.any():
                rr = np.maximum(r[m][:, None], 1e-3)
                F[i] += (d[m] / rr * (dmin - rr)).sum(0) * .5
        F += (T - P) * .02
        P += F * .3
    B = list(zip(np.tile([12, 30], n), np.tile([W - 12, H - 25], n)))
    def f(z):
        e = np.maximum(0, campo(D, z) - D0 - 2)
        return ((z - T.ravel()) ** 2).sum() + kmar * (e ** 2).sum()

    def fj(z):
        e = np.maximum(0, campo(D, z) - D0 - 2)
        g = 2 * (z - T.ravel())
        g[0::2] += 2 * kmar * e * campo(gx, z)
        g[1::2] += 2 * kmar * e * campo(gy, z)
        return g

    def restricciones(near):
        pares = [(i, j) for i in range(n) for j in range(i + 1, n) if np.hypot(*(T[i] - T[j])) < 300 or (i, j) in near]

        def sep(z):
            Z = z.reshape(-1, 2)
            return np.array([np.hypot(*(Z[i] - Z[j])) - dmin for i, j in pares])

        def sepJ(z):
            Z = z.reshape(-1, 2)
            J = np.zeros((len(pares), z.size))
            for k, (i, j) in enumerate(pares):
                d = Z[i] - Z[j]
                r = max(np.hypot(*d), 1e-6)
                J[k, 2 * i:2 * i + 2], J[k, 2 * j:2 * j + 2] = d / r, -d / r
            return J
        A, b = [], []
        for i, j in near:
            dT = T[i] - T[j]
            for ax in (0, 1):
                if abs(dT[ax]) >= SIGNIF and abs(dT[ax]) >= razon * abs(dT[1 - ax]):
                    row = np.zeros(2 * n)
                    s = np.sign(dT[ax])
                    row[2 * i + ax], row[2 * j + ax] = s, -s
                    A.append(row)
                    b.append(min(.3 * abs(dT[ax]), 5))
        A, b = np.array(A), np.array(b)
        nl = [(i, j) for i, j in near if np.hypot(*(T[i] - T[j])) > 3]
        U = [(T[i] - T[j]) / np.hypot(*(T[i] - T[j])) for i, j in nl]

        def ang(z):
            Z = z.reshape(-1, 2)
            return np.array([(Z[i] - Z[j]) @ u - cos * np.hypot(*(Z[i] - Z[j])) for (i, j), u in zip(nl, U)])

        def angJ(z):
            Z = z.reshape(-1, 2)
            J = np.zeros((len(nl), z.size))
            for k, ((i, j), u) in enumerate(zip(nl, U)):
                d = Z[i] - Z[j]
                g = u - cos * d / max(np.hypot(*d), 1e-6)
                J[k, 2 * i:2 * i + 2], J[k, 2 * j:2 * j + 2] = g, -g
            return J
        return [(sep, sepJ), (lambda z: A @ z - b, lambda z: A), (ang, angJ)]

    def resolver(z, G):
        def pen(z, mu):
            v, gr = f(z), fj(z)
            for c, J in G:
                m = np.minimum(c(z), 0)
                v += mu * (m ** 2).sum()
                gr = gr + 2 * mu * (J(z).T @ m)
            return v, gr
        for mu in (1, 10, 100, 1e3, 1e4):
            z = minimize(pen, z, args=(mu,), jac=True, bounds=B, method='L-BFGS-B', options={'maxiter': 5000}).x
        return minimize(f, z, jac=fj, constraints=[{'type': 'ineq', 'fun': c, 'jac': J} for c, J in G], bounds=B, method='SLSQP',
                        options={'maxiter': 2000, 'ftol': 1e-6}).x
    near = {(i, j) for i in range(n) for j in range(i + 1, n) if np.hypot(*(T[i] - T[j])) < vecino0}
    z = P.ravel()
    for _ in range(4):  # los que quedan cerca en el mapa también pasan a ser vecinos
        z = resolver(z, restricciones(near))
        Z = z.reshape(-1, 2)
        nuevos = {(i, j) for i in range(n) for j in range(i + 1, n) if np.hypot(*(Z[i] - Z[j])) < VECINO} - near
        if not nuevos:
            break
        near |= nuevos
    return [[round(float(x), 1), round(float(y), 1)] for x, y in z.reshape(-1, 2)]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--min', type=float, default=50)
    ap.add_argument('--reacomodar', action='store_true')
    ap.add_argument('--mar', action='store_true', help='lista los pines cuyo centro cae en el mar y el punto de tierra más cercano')
    a = ap.parse_args()
    nombres, T, mapa = datos()
    if a.mar:
        fuera = en_el_mar(nombres, mapa['pts'], mapa, T)
        print(f"Pines con el centro en el mar: {len(fuera)}")
        for i, n, p, d, q in fuera:
            print(f"  {i:2d} {n:<20s} {p} a {d:4.1f} de la costa · tierra más cercana (de su pedazo de tierra) {q} · mover {math.hypot(q[0] - p[0], q[1] - p[1]):.1f}")
        print()
    if a.reacomodar:
        mapa['pts'] = reacomodar(T, mapa['W'], mapa['H'], mapa['land'])
        txt = json.dumps(mapa, ensure_ascii=False, separators=(',', ':'))
        open(MAPA, 'w', encoding='utf8').write(txt)
        print('world-map.json: pines reacomodados\n')
    sys.exit(0 if chequear(nombres, T, mapa['pts'], mapa['W'], a.min) else 1)


if __name__ == '__main__':
    main()
