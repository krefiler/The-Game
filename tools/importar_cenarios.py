#!/usr/bin/env python3
"""Importa os pacotes de fundo (Craftpix) para o jogo.

Uso (na raiz do projeto):  python3 tools/importar_cenarios.py

Lê as pastas montanhas/, naatureza/ e nuvens/ (pacotes originais, fora do git), copia as camadas
de cada cenário para public/img/cenarios/<id>/<n>.png (1 = céu, ao fundo; a última = mais perto)
e gera public/js/view/scenes.js com a lista de cenários e a paleta do chão de cada um.

A cor do chão sai da camada da frente (as linhas de baixo, onde fica a grama/neve do cenário):
uma cor típica e uma de sombra; o jogo (view/terrainView.js) tira delas os tons da grama e tinge
a terra. Os cenários só de céu (nuvens) ficam com a grama padrão.
"""
import glob
import json
import os
import re
import shutil
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_IMG = os.path.join(ROOT, 'public', 'img', 'cenarios')
OUT_JS = os.path.join(ROOT, 'public', 'js', 'view', 'scenes.js')

# (id, pasta, tipo, nome). tipo: 'land' = tem chão na frente; 'sky' = só céu e nuvens (nuvens andam com o vento)
SCENES = [
    ('m1', 'montanhas/m1', 'land', 'Pico Lilás'),
    ('m2', 'montanhas/m2', 'land', 'Pico Carmim'),
    ('m3', 'montanhas/m3', 'land', 'Picos Gelados'),
    ('m4', 'montanhas/m4', 'land', 'Planalto'),
    ('m5', 'montanhas/m5', 'land', 'Vale dos Picos'),
    ('m6', 'montanhas/m6', 'land', 'Monte Azul'),
    ('m7', 'montanhas/m7', 'land', 'Cânion'),
    ('m8', 'montanhas/m8', 'land', 'Rochas na Neve'),
    ('n1', 'naatureza/nature_1', 'land', 'Grande Árvore'),
    ('n2', 'naatureza/nature_2', 'land', 'Campina'),
    ('n3', 'naatureza/nature_3', 'land', 'Montanha Verde'),
    ('n4', 'naatureza/nature_4', 'land', 'Bosque'),
    ('n5', 'naatureza/nature_5', 'land', 'Nuvem de Verão'),
    ('n6', 'naatureza/nature_6', 'land', 'Aurora'),
    ('n7', 'naatureza/nature_7', 'land', 'Rochedos'),
    # nature_8 (falésia com mar) é uma cena única que não emenda e briga com o mar do jogo: fica de fora
] + [(f'c{i}', f'nuvens/Clouds/Clouds {i}', 'sky', n) for i, n in enumerate(
    ['Céu Azul', 'Céu Lavanda', 'Noite', 'Entardecer', 'Céu Claro', 'Céu Cinza', 'Pôr do Sol', 'Céu Violeta'], 1)]


def read_png(path):
    """Decodifica PNG 8 bits (paleta, RGB ou RGBA) só com a biblioteca padrão. Devolve w, h, pixels[y][x] = (r,g,b,a)."""
    d = open(path, 'rb').read()
    i, idat, pal, trns = 8, b'', None, b''
    while i < len(d):
        n = struct.unpack('>I', d[i:i + 4])[0]
        t, c = d[i + 4:i + 8], d[i + 8:i + 8 + n]
        i += 12 + n
        if t == b'IHDR':
            w, h, bd, ct = struct.unpack('>IIBB', c[:10])
        elif t == b'IDAT':
            idat += c
        elif t == b'PLTE':
            pal = [tuple(c[j:j + 3]) for j in range(0, len(c), 3)]
        elif t == b'tRNS':
            trns = c
    if bd != 8:
        raise ValueError(f'{path}: só PNG de 8 bits')
    raw = zlib.decompress(idat)
    bpp = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct]
    stride = w * bpp
    rows, prev, k = [], bytearray(stride), 0
    for _ in range(h):
        f, line = raw[k], bytearray(raw[k + 1:k + 1 + stride])
        k += 1 + stride
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if f == 1:
                line[x] = (line[x] + a) & 255
            elif f == 2:
                line[x] = (line[x] + b) & 255
            elif f == 3:
                line[x] = (line[x] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line

    def px(r, x):
        if ct == 3:
            ix = r[x]
            return pal[ix] + ((trns[ix] if ix < len(trns) else 255),)
        if ct == 6:
            return tuple(r[x * 4:x * 4 + 4])
        if ct == 2:
            return tuple(r[x * 3:x * 3 + 3]) + (255,)
        if ct == 4:
            return (r[x * 2],) * 3 + (r[x * 2 + 1],)
        return (r[x],) * 3 + (255,)
    return w, h, [[px(r, x) for x in range(w)] for r in rows]


def layer_files(folder):
    """Camadas numeradas (1.png, 2.png, 3_3.png...), do fundo para a frente."""
    fs = [f for f in glob.glob(os.path.join(ROOT, folder, '*.png')) if re.match(r'^\d+(_\d+)?\.png$', os.path.basename(f))]
    return sorted(fs, key=lambda f: int(re.match(r'(\d+)', os.path.basename(f)).group(1)))


def coverage(p, w, h):
    return sum(1 for y in range(0, h, 2) for x in range(0, w, 4) if p[y][x][3] > 0) / ((h // 2) * (w // 4))


def ground_palette(p, w, h):
    """Três tons (claro, médio, escuro) das linhas de baixo da camada da frente."""
    cols = [p[y][x][:3] for y in range(h - 60, h) for x in range(0, w, 2) if p[y][x][3] > 200]
    if len(cols) < 200:
        return None
    lum = lambda c: c[0] * .3 + c[1] * .59 + c[2] * .11
    cols.sort(key=lum)

    def around(q):   # média de uma faixa estreita em volta do quantil q
        a, b = int(len(cols) * max(0, q - .05)), int(len(cols) * min(1, q + .05))
        part = cols[a:b] or cols
        return [round(sum(c[k] for c in part) / len(part)) for k in range(3)]
    # top = cor típica do chão do cenário; dark = sombra dele (o jogo deriva os tons da grama e tinge a terra)
    return {'top': around(.6), 'dark': around(.1)}


def scene_light(sky, others):
    """light = cor média do céu (luz ambiente); shade = sombra típica das camadas da frente.
    O jogo usa as duas para tingir os personagens e o contorno deles, e para a névoa do fundo."""
    lum = lambda c: c[0] * .3 + c[1] * .59 + c[2] * .11
    cols = [c[:3] for r in sky[::4] for c in r[::4] if c[3] > 0]
    light = [round(sum(c[k] for c in cols) / len(cols)) for k in range(3)]
    if not others:
        others = cols
    others = sorted(others, key=lum)
    part = others[:max(1, len(others) // 10)]   # os 10% mais escuros
    shade = [round(sum(c[k] for c in part) / len(part)) for k in range(3)]
    return {'light': light, 'shade': shade}


def main():
    if os.path.isdir(OUT_IMG):
        shutil.rmtree(OUT_IMG)
    out = []
    for sid, folder, kind, name in SCENES:
        files = layer_files(folder)
        if not files:
            print(f'pulei {sid}: nenhuma camada em {folder}')
            continue
        dst = os.path.join(OUT_IMG, sid)
        os.makedirs(dst)
        kept, front, sky, dark = 0, None, None, []
        for f in files:
            w, h, p = read_png(f)
            if coverage(p, w, h) < .002:   # camada vazia
                continue
            kept += 1
            shutil.copyfile(f, os.path.join(dst, f'{kept}.png'))
            if kept == 1:
                sky = p
            else:
                dark += [p[y][x][:3] for y in range(0, h, 3) for x in range(0, w, 3) if p[y][x][3] > 200]
            if coverage(p, w, h) > .05:
                front = (w, h, p)
        entry = {'id': sid, 'name': name, 'kind': kind, 'layers': kept}
        entry.update(scene_light(sky, dark))
        if kind == 'land' and front:
            pal = ground_palette(front[2], front[0], front[1])
            if pal:
                entry['ground'] = pal
        out.append(entry)
        print(f'{sid:3s} {name:16s} {kept} camadas  chão={entry.get("ground")}')
    js = ('// GERADO por tools/importar_cenarios.py: não edite à mão (rode o script de novo).\n'
          '// Cenários de fundo: camadas em public/img/cenarios/<id>/<n>.png, 1 = céu (fundo), a última = mais perto.\n'
          '// kind: land = tem chão na frente (ground = tons do topo do terreno); sky = só céu, nuvens andam com o vento.\n'
          'export const SCENE_W = 576, SCENE_H = 324;\n'
          'export const SCENES = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n')
    open(OUT_JS, 'w', encoding='utf-8').write(js)
    print(f'{len(out)} cenários → {os.path.relpath(OUT_JS, ROOT)}')


if __name__ == '__main__':
    main()
