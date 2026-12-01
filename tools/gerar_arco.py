#!/usr/bin/env python3
"""Gera as folhas de sprite dos heróis (Gata, Capuz e Gota) com cada arco novo (pasta "novos arcos", ícones Icon1 a Icon6), com a corda animada.

Uso (precisa do Pillow, só para gerar; o jogo não depende dele):
    pip3 install pillow
    python3 tools/gerar_arco.py                    # todos os arcos, para os 3 heróis
    python3 tools/gerar_arco.py b2 b3fx            # só alguns arcos
    python3 tools/gerar_arco.py --heroi 2 3 b6fx   # só alguns heróis (1 Gata, 2 Capuz, 3 Gota)

Saída: public/img/herois/<herói>/arcos/<id>/{1,2,3,4,Idle,Walk,Hurt,Death}.png (o Attack.png é o do herói).
Parte das folhas originais de cada herói (public/img/herois/<n>): mantém o corpo e o braço, apaga o arco laranja
e desenha o novo por código, no mesmo ângulo e no mesmo lugar da mão, em 6 quadros:
  0 mirando · 1 puxando a corda (meio) · 2 puxando (total) · 3 soltou · 4 pegando outra flecha · 5 flecha no arco
As cores, a espessura e o estilo de cada arco vêm dos ícones (tabela BOWS); o efeito de cada um (gotas, faíscas,
espinhos, tentáculos, raios) é desenhado por código. Arcos com efeito têm FXN linhas por folha: cada linha é o mesmo
quadro com uma fase do efeito, e o jogo percorre as linhas em laço o tempo todo (parado, andando e mirando).
Nas folhas Idle, Walk, Hurt e Death o arco laranja pequeno é trocado pelo arco novo, de pé, na mão.
As folhas de braço dos 3 heróis têm o mesmo molde (só mudam as cores): a Gata serve de máscara para saber o que é
arco, corda e contorno em cada pixel. Para um herói novo: acrescente-o em HEROIS (cor do contorno) e em BOW_SHEETS.
Para adicionar outro arco: acrescente uma entrada em BOWS, rode o script e registre os ids em
public/js/config.js (LOOK.bow) e accounts.py (LOOK_LEVEL["bow"]).
"""
import math
import os
import random
import sys
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEROIS = {1: dict(nome='Gata', contorno=(4, 25, 63)), 2: dict(nome='Capuz', contorno=(42, 48, 78)), 3: dict(nome='Gota', contorno=(4, 25, 63))}
pasta = lambda h: os.path.join(RAIZ, 'public', 'img', 'herois', str(h))
REF = 1   # herói cujas folhas servem de máscara (cores de arco, corda, contorno e mão conhecidas)
F = 42   # tamanho do quadro

# cores do pacote original dos heróis (arco laranja, flecha/corda branca, contorno azul-marinho, mão roxa)
TAN, WHITE, NAVY, PURPLE = (229, 155, 106), (252, 254, 254), (4, 25, 63), (120, 11, 247)
STRING, SILVER = (212, 234, 238), (177, 210, 203)

# folha do braço → ângulo do tiro (ver armFor em view/sprites.js)
ANGULO = {'1': 80, '2': 35, '3': 0, '4': -35}
# aperto da corda em cada quadro (0 = relaxada, 1 = esticada ao máximo, negativo = corda que passou do ponto ao soltar)
PUXAR = [0.08, 0.55, 1.0, -0.3, 0.0, 0.12]
DRAW = 5.0   # quanto a corda anda para trás no aperto máximo, em px
FXN = 12     # fases do efeito (linhas de cada folha); o jogo lê quantas são pela altura da imagem

# Cada arco: forma (H = meio comprimento, B = barriga, FLEX = quanto as pontas dobram, esp = espessura, estilo),
# paleta (hi/mid/lo = madeira, spec = brilho, tip/tip2 = pontas, out = contorno) e o efeito (cores e tipo).
# estilos: liso · zigue (madeira em ziguezague) · garras (pontas em gancho) · espinhos (farpas) · cabo (empunhadura preta)
BOWS = {
    'b1': dict(H=8.0, B=2.6, FLEX=2.0, esp=1.3, estilo='liso',      # jade
               pal=dict(hi=(14, 122, 88), mid=(5, 84, 60), lo=(2, 48, 34), spec=(160, 205, 209), tip=SILVER, tip2=WHITE, out=(0, 6, 2)),
               fx=dict(tipo='gotas', pal=dict(hi=(34, 178, 144), mid=(8, 135, 106), lo=(2, 84, 57), spec=(150, 235, 215)),
                       cores=[(82, 201, 170), (8, 135, 106), (4, 106, 77)])),
    'b2': dict(H=8.2, B=2.6, FLEX=2.0, esp=1.35, estilo='liso',     # dourado
               pal=dict(hi=(214, 165, 34), mid=(157, 108, 18), lo=(94, 46, 4), spec=(254, 250, 179), tip=(234, 252, 255), tip2=WHITE, out=(37, 6, 3)),
               fx=dict(tipo='faiscas', pal=dict(hi=(236, 190, 60), mid=(179, 143, 33), lo=(129, 95, 13), spec=WHITE),
                       cores=[(254, 250, 179), (198, 179, 78), (152, 100, 12)])),
    'b3': dict(H=8.2, B=2.4, FLEX=2.2, esp=1.3, estilo='zigue',     # sombrio
               pal=dict(hi=(110, 124, 138), mid=(66, 76, 84), lo=(79, 0, 39), spec=(206, 63, 202), tip=(206, 63, 202), tip2=(255, 140, 250), out=(2, 2, 8)),
               fx=dict(tipo='espinhos', pal=dict(hi=(130, 142, 158), mid=(80, 90, 100), lo=(96, 0, 66), spec=(240, 100, 235)),
                       cores=[(190, 40, 180), (110, 10, 96), (60, 0, 52)])),
    'b4': dict(H=8.0, B=2.8, FLEX=2.4, esp=1.7, estilo='garras',    # carmesim
               pal=dict(hi=(226, 24, 22), mid=(150, 20, 20), lo=(70, 4, 6), spec=(247, 116, 155), tip=(247, 7, 8), tip2=(255, 120, 130), out=(12, 2, 1)),
               fx=dict(tipo='tentaculos', pal=dict(hi=(236, 40, 34), mid=(160, 24, 24), lo=(90, 8, 10), spec=(255, 140, 170)),
                       cores=[(190, 20, 18), (120, 8, 8), (70, 4, 2)])),
    'b5': dict(H=8.4, B=2.4, FLEX=2.0, esp=1.35, estilo='espinhos',  # obsidiana (só existe com efeito no pacote)
               pal=dict(hi=(54, 104, 116), mid=(22, 44, 50), lo=(8, 16, 18), spec=(120, 190, 200), tip=(104, 160, 170), tip2=(190, 240, 245), out=(1, 1, 3)),
               fx=dict(tipo='espinhos', pal={}, cores=[(150, 215, 225), (54, 104, 116), (22, 44, 50)])),
    'b6': dict(H=8.0, B=2.6, FLEX=2.0, esp=1.35, estilo='cabo',     # lava
               pal=dict(hi=(214, 70, 8), mid=(150, 20, 6), lo=(22, 8, 2), spec=(255, 176, 48), tip=(248, 167, 0), tip2=(255, 240, 120), out=(0, 0, 0)),
               fx=dict(tipo='raios', pal=dict(hi=(230, 90, 10), mid=(170, 40, 8), lo=(22, 8, 2), spec=(255, 210, 60)),
                       cores=[(255, 255, 0), (251, 216, 4), (248, 167, 0)])),
}
# arcos que existem no jogo: id → (arco, com efeito?)
VARIANTES = {'b1': ('b1', False), 'b1fx': ('b1', True), 'b2': ('b2', False), 'b2fx': ('b2', True),
             'b3': ('b3', False), 'b3fx': ('b3', True), 'b4': ('b4', False), 'b4fx': ('b4', True),
             'b5': ('b5', True), 'b6': ('b6', False), 'b6fx': ('b6', True)}


class Grade:
    """Quadro 42x42 com cor por pixel (ausente = transparente)."""
    def __init__(self):
        self.p = {}

    def pôr(self, x, y, c, sobre=True):
        x, y = round(x), round(y)
        if 0 <= x < F and 0 <= y < F and (sobre or (x, y) not in self.p):
            self.p[(x, y)] = c

    def contorno(self, cor):
        novos = {}
        for (x, y) in self.p:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in self.p and 0 <= q[0] < F and 0 <= q[1] < F:
                    novos[q] = cor
        self.p.update(novos)

    def para_imagem(self):
        im = Image.new('RGBA', (F, F), (0, 0, 0, 0))
        for (x, y), c in self.p.items():
            if 0 <= x < F and 0 <= y < F:
                im.putpixel((x, y), (*c, 255))
        return im


def linha(x0, y0, x1, y1):
    """Pontos inteiros de uma linha (Bresenham)."""
    x0, y0, x1, y1 = round(x0), round(y0), round(x1), round(y1)
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err, pts = dx + dy, []
    while True:
        pts.append((x0, y0))
        if x0 == x1 and y0 == y1:
            return pts
        e2 = 2 * err
        if e2 >= dy: err += dy; x0 += sx
        if e2 <= dx: err += dx; y0 += sy


def separar_braco(im, ref, contorno):
    """Tira o arco antigo (laranja, corda/flecha e contorno) de um quadro do herói e devolve só o braço, com contorno novo.
    O que é arco/corda/contorno vem do quadro equivalente da Gata (ref), porque em alguns heróis o braço também é branco."""
    d, r = im.load(), ref.load()
    g = Grade()
    for y in range(F):
        for x in range(F):
            if d[x, y][3] and r[x, y][:3] not in (TAN, WHITE, NAVY):
                g.p[(x, y)] = d[x, y][:3]
    g.contorno(contorno)
    return g


def stats(im):
    """Centro dos pixels laranja (arco) e roxos (mão) do quadro."""
    d = im.load()
    pts = {k: [(x, y) for y in range(F) for x in range(F) if d[x, y][:3] == c and d[x, y][3]] for k, c in (('tan', TAN), ('pur', PURPLE))}
    cen = lambda v: (sum(x for x, _ in v) / len(v), sum(y for _, y in v) / len(v)) if v else None
    return cen(pts['tan']), cen(pts['pur'])


# ---------------------------------------------------------------- efeitos (ph = fase 0..FXN-1; o laço fecha em FXN)
def fx_gotas(g, am, a, p, ph, cores):
    """Gotejar: muitos riscos que descem a partir do arco sem parar, e brilhos em cruz que piscam."""
    for k, idx in enumerate((8, 16, 24, 32, 40, 48, 56, 64, 72, 80)):
        t, x, y = am[idx]
        desce = ((ph + k * 5) % FXN) * 1.0
        comp = 4 + (k % 3)
        for s in range(comp):
            g.pôr(x + (k % 3) - 1, y + 2 + desce + s, cores[min(2, s * 3 // comp)], sobre=False)
    for k, idx in enumerate((16, 40, 66, 84)):
        if (ph // 3 + k) % 2 == 0:
            t, x, y = am[idx]
            cx, cy = x + a[0] * 4 + (k % 2) * 2 - 1, y + a[1] * 4 - 3
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (0, 2), (0, -2)):
                g.pôr(cx + dx, cy + dy, cores[0] if (dx, dy) == (0, 0) else cores[1], sobre=False)


def fx_faiscas(g, am, a, p, ph, cores):
    """Chuva de faíscas douradas que nascem no arco, sobem e se apagam."""
    for k in range(16):
        t, x, y = am[int(len(am) * (.04 + .06 * k))]
        v = (ph + k * 5) % FXN
        d = 1 + v * 1.1
        px, py = x + a[0] * d * .9 + (k % 3 - 1), y + a[1] * d * .9 - d * .7
        g.pôr(px, py, cores[min(2, v // 4)], sobre=False)
        if k % 2 == 0 and v < 7:                 # as mais novas brilham em cruz
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                g.pôr(px + dx, py + dy, cores[1], sobre=False)


def fx_espinhos(g, am, a, p, ph, cores):
    """Espinhos que saem da madeira e pulsam (crescem e encolhem)."""
    for k, idx in enumerate((6, 14, 22, 30, 38, 46, 54, 62, 70, 78, 86)):
        t, x, y = am[idx]
        s = 1 if k % 2 else -1
        dirx, diry = a[0] * s + p[0] * .5 * ((k % 3) - 1), a[1] * s + p[1] * .5 * ((k % 3) - 1)
        comp = 6 + round(2 * math.sin(2 * math.pi * (ph + k * 2) / FXN))
        for j in range(2, comp + 2):
            g.pôr(x + dirx * j, y + diry * j, cores[0] if j >= comp else cores[1] if j > 3 else cores[2], sobre=False)


def fx_tentaculos(g, am, a, p, ph, cores):
    """Tentáculos escuros e compridos que ondulam para fora do arco (onda que viaja pelo tentáculo)."""
    for k, idx in enumerate((8, 18, 28, 38, 48, 58, 68, 78, 86)):
        t, x, y = am[idx]
        s = 1 if k % 2 else -1
        for j in range(1, 12):
            off = math.sin(j * .75 - 2 * math.pi * ph / FXN + k * 1.7) * (1 + j * .2)
            px, py = x + a[0] * s * j * .95 + p[0] * off, y + a[1] * s * j * .95 + p[1] * off
            g.pôr(px, py, cores[min(2, j // 4)], sobre=False)
            if j < 6:
                g.pôr(px + 1, py, cores[min(2, j // 4)], sobre=False)    # mais grosso perto do arco


def fx_raios(g, am, a, p, ph, cores):
    """Raios amarelos compridos em zigue-zague que piscam e mudam de forma."""
    for k, idx in enumerate((6, 16, 26, 36, 46, 56, 66, 76, 86)):
        if (ph // 2 + k) % 3 == 0:
            continue
        rng = random.Random(ph * 31 + k * 7)
        t, x, y = am[idx]
        s = 1 if k % 2 else -1
        ang = math.atan2(a[1] * s, a[0] * s) + rng.uniform(-.8, .8)
        px, py = x, y
        for seg in range(4):
            ang += rng.uniform(-1.1, 1.1)
            nx, ny = px + math.cos(ang) * 4, py + math.sin(ang) * 4
            for (lx, ly) in linha(px, py, nx, ny):
                g.pôr(lx, ly, cores[seg % 3], sobre=False)
            px, py = nx, ny


EFEITOS = {'gotas': fx_gotas, 'faiscas': fx_faiscas, 'espinhos': fx_espinhos, 'tentaculos': fx_tentaculos, 'raios': fx_raios}


# ---------------------------------------------------------------- o arco
def desenhar_arco(g, gx, gy, ang, puxar, bow, com_fx, quadro, flecha, fase=0):
    """Desenha arco, corda e flecha em g. (gx, gy) = empunhadura; ang = direção do tiro em graus (0 = direita, 90 = cima)."""
    th = math.radians(ang)
    a = (math.cos(th), -math.sin(th))        # para onde o tiro vai (tela: y cresce para baixo)
    p = (-math.sin(th), -math.cos(th))       # perpendicular: ponta "de cima" do arco
    pal = dict(bow['pal'])
    if com_fx and bow['fx']:
        pal.update(bow['fx']['pal'])
    H, B, esp, estilo = bow['H'], bow['B'], bow['esp'], bow['estilo']
    flex = bow['FLEX'] * puxar
    ponto = lambda u, v: (gx + a[0] * u + p[0] * v, gy + a[1] * u + p[1] * v)

    # madeira: parábola com a barriga (B) na empunhadura; as pontas vão para trás quando a corda é puxada
    am, n = [], 90
    for i in range(n + 1):
        t = -1 + 2 * i / n
        u = B - (B + flex) * t * t
        if estilo == 'zigue':
            u += 1.3 * (abs(((t * 3.0) % 2) - 1) * 2 - 1)
        if estilo == 'garras' and abs(t) > .78:
            u -= 3.2 * ((abs(t) - .78) / .22) ** 2
        x, y = ponto(u, H * t)
        am.append((t, x, y))
    mad = Grade()
    for t, x, y in am:
        r = esp * (1 - .38 * abs(t))         # mais grossa no meio, fina nas pontas
        for j in range(int(y - 3), int(y + 4)):
            for i in range(int(x - 3), int(x + 4)):
                if (i - x) ** 2 + (j - y) ** 2 <= r * r + .1:
                    mad.p[(i, j)] = None
    for (i, j) in list(mad.p):
        t, x, y = min(am, key=lambda s: (s[1] - i) ** 2 + (s[2] - j) ** 2)
        lado = (i - x) * a[0] + (j - y) * a[1]
        c = pal['hi'] if lado > .35 else pal['lo'] if lado < -.35 else pal['mid']
        if .3 < abs(t) < .62 and lado > -.1 and t > 0: c = pal['spec']
        if abs(t) > .86: c = pal['tip']
        if abs(t) > .97: c = pal['tip2']
        if estilo == 'cabo' and abs(t) < .2: c = pal['lo']
        mad.p[(i, j)] = c
    if estilo == 'espinhos':                  # farpas na frente e atrás da madeira
        for k, idx in enumerate((18, 32, 58, 72)):
            t, x, y = am[idx]
            s = 1 if k % 2 else -1
            for j in range(2, 4 + k % 2):
                mad.p[(round(x + a[0] * s * j), round(y + a[1] * s * j))] = pal['mid'] if j == 2 else pal['tip']
    mad.contorno(pal['out'])
    ponta = lambda s: ponto(-flex, H * s)
    (tx0, ty0), (tx1, ty1) = ponta(-1), ponta(1)
    nó = ponto(-(DRAW + flex) * puxar if puxar >= 0 else -puxar * 2.0, 0)
    for k, c in mad.p.items():
        g.p[k] = c

    # corda: ponta de cima → ponto onde a mão puxa → ponta de baixo (sombra fina embaixo, para aparecer em qualquer fundo)
    corda = {}
    for (x0, y0, x1, y1) in ((tx0, ty0, nó[0], nó[1]), (nó[0], nó[1], tx1, ty1)):
        for pt in linha(x0, y0, x1, y1):
            corda[pt] = STRING
    for (x, y) in corda:
        g.pôr(x, y + 1, pal['out'], sobre=False)
    for (x, y), c in corda.items():
        g.pôr(x, y, c)

    # flecha: da corda até um pouco depois da empunhadura (só nos quadros em que ela existe)
    if flecha:
        giro = math.radians(35) if quadro == 4 else 0.0     # no quadro 4 a flecha chega inclinada
        af = (a[0] * math.cos(giro) - a[1] * math.sin(giro), a[0] * math.sin(giro) + a[1] * math.cos(giro))
        cauda = nó if quadro != 4 else ponto(-3, -1)
        comp = 13 if quadro != 5 else 11
        seta = linha(cauda[0], cauda[1], cauda[0] + af[0] * comp, cauda[1] + af[1] * comp)
        for (x, y) in seta:
            g.pôr(x, y + 1, pal['out'], sobre=False)
        for (x, y) in seta:
            g.p[(x, y)] = WHITE if (x, y) not in seta[-3:] else SILVER

    if com_fx and bow['fx']:
        EFEITOS[bow['fx']['tipo']](g, am, a, p, fase, bow['fx']['cores'])
    return am


def folga(g):
    """Quanto deslocar o desenho para não passar da borda do quadro."""
    xs = [x for x, _ in g.p]; ys = [y for _, y in g.p]
    return (max(0, 2 - min(xs)) + min(0, F - 3 - max(xs)), max(0, 2 - min(ys)) + min(0, F - 3 - max(ys)))


def linhas(bow, com_fx):
    """Quantas linhas de fase tem a folha: FXN com efeito (o jogo percorre em laço), 1 sem."""
    return FXN if com_fx and bow['fx'] else 1


def gerar_braco(h, bow, com_fx, nome):
    folha = Image.open(os.path.join(pasta(h), nome + '.png')).convert('RGBA')
    ref = Image.open(os.path.join(pasta(REF), nome + '.png')).convert('RGBA')
    ang = ANGULO[nome]
    tan0, pur0 = stats(ref.crop((0, 0, F, F)))
    n = linhas(bow, com_fx)
    saida = Image.new('RGBA', (folha.width, F * n), (0, 0, 0, 0))
    for q in range(6):
        quadro, rq = folha.crop((q * F, 0, q * F + F, F)), ref.crop((q * F, 0, q * F + F, F))
        _, pur = stats(rq)
        gx, gy = tan0[0] + (pur[0] - pur0[0]), tan0[1] + (pur[1] - pur0[1])    # a empunhadura acompanha a mão
        flecha = q in (0, 1, 2, 4, 5)
        prova = Grade(); desenhar_arco(prova, gx, gy, ang, PUXAR[q], bow, False, q, flecha)   # só para medir
        dx, dy = folga(prova)
        for r in range(n):
            g = separar_braco(quadro, rq, HEROIS[h]['contorno'])
            desenhar_arco(g, gx + dx, gy + dy, ang, PUXAR[q], bow, com_fx, q, flecha, r)
            saida.alpha_composite(g.para_imagem(), (q * F, r * F))
    return saida


def trocar_arco_do_corpo(h, bow, com_fx, nome):
    """Idle, Walk, Hurt e Death: tira o arco laranja pequeno e põe o arco novo na mão (de pé, sem flecha)."""
    contorno = HEROIS[h]['contorno']
    folha = Image.open(os.path.join(pasta(h), nome + '.png')).convert('RGBA')
    n = linhas(bow, com_fx)
    saida = Image.new('RGBA', (folha.width, F * n), (0, 0, 0, 0))
    for q in range(folha.width // F):
        quadro = folha.crop((q * F, 0, q * F + F, F))
        d = quadro.load()
        tan = [(x, y) for y in range(F) for x in range(F) if d[x, y][:3] == TAN and d[x, y][3]]
        if not tan:
            for r in range(n):
                saida.alpha_composite(quadro, (q * F, r * F))
            continue
        cx, cy = sum(x for x, _ in tan) / len(tan), sum(y for _, y in tan) / len(tan)
        tiras = set(tan)
        base = Grade()
        for y in range(F):
            for x in range(F):
                if d[x, y][3] and (x, y) not in tiras:
                    base.p[(x, y)] = d[x, y][:3]
        # sobras do contorno do arco antigo: contorno que ficou colado só nos pixels apagados
        for (x, y), c in list(base.p.items()):
            if c == contorno and any((x + dx, y + dy) in tiras for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                if not any(base.p.get((x + dx, y + dy), contorno) != contorno for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    del base.p[(x, y)]
        prova = Grade(); desenhar_arco(prova, cx + 2, cy, 0, 0.0, bow, False, 0, False)
        dx, dy = folga(prova)
        for r in range(n):
            corpo = Grade(); corpo.p = dict(base.p)
            desenhar_arco(corpo, cx + 2 + dx, cy + dy, 0, 0.0, bow, com_fx, 0, False, r)
            saida.alpha_composite(corpo.para_imagem(), (q * F, r * F))
    return saida


def main():
    args = sys.argv[1:]
    herois, ids = [], []
    modo = None
    for a in args:
        if a == '--heroi': modo = 'h'; continue
        (herois if (modo == 'h' and a.isdigit()) else ids).append(int(a) if (modo == 'h' and a.isdigit()) else a)
    herois, ids = herois or list(HEROIS), ids or list(VARIANTES)
    for h in herois:
        for vid in ids:
            arco, com_fx = VARIANTES[vid]
            bow = BOWS[arco]
            saida = os.path.join(pasta(h), 'arcos', vid)
            os.makedirs(saida, exist_ok=True)
            for nome in ('Idle', 'Walk', 'Hurt', 'Death'):
                trocar_arco_do_corpo(h, bow, com_fx, nome).save(os.path.join(saida, nome + '.png'))
            for nome in ANGULO:
                gerar_braco(h, bow, com_fx, nome).save(os.path.join(saida, nome + '.png'))
            print('gerado:', os.path.relpath(saida, RAIZ))


if __name__ == '__main__':
    sys.exit(main())
