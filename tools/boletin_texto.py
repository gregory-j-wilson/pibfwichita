"""Turn a weekly bulletin PDF into the text version the site shows (boletines/<fecha>.json).
Usage: python3 tools/boletin_texto.py boletines/2026-12-20.pdf > boletines/2026-12-20.json
Needs pdftohtml (poppler-utils). Best effort: check the result and fix by hand if needed."""
import html, json, re, subprocess, sys
import xml.etree.ElementTree as ET

DAYS = ['Lunes', 'Martes', 'Miércoles', 'Miercoles', 'Jueves', 'Viernes', 'Sábado', 'Sabado', 'Domingo']
DAY_RE = re.compile(r'^\s*(Lunes|Martes|Mi[ée]rcoles|Jueves|Viernes|S[áa]bado|Domingo)\s*:\s*(.*)$', re.I)
DATE_RE = re.compile(r'^\s*(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(del?\s+)?(\d{4})\s*$', re.I)
BDAY_RE = re.compile(r'^(.*?)\s+(\d{1,2}\s+de\s+[A-Za-zÁÉÍÓÚáéíóú]+)\s*$')
REF_RE = re.compile(r'^\s*([123]\s*)?[A-Za-zÁÉÍÓÚáéíóúñÑ]+(\s+de\s+[A-Za-zÁÉÍÓÚáéíóú]+)?\s*\d+\s*:\s*\d+(\s*[\-–,]\s*\d+|\s+y\s+\d+)*\s*$')


def norm(s):
    s = s.replace('\xa0', ' ')
    s = re.sub(r'\s+', ' ', s)
    return s.strip()


def lines_of(pdf):
    xml = subprocess.run(['pdftohtml', '-xml', '-i', '-q', '-stdout', pdf], capture_output=True, text=True).stdout
    xml = re.sub(r'<!DOCTYPE[^>]*>', '', xml)
    root = ET.fromstring(xml)
    out = []
    for pi, page in enumerate(root.iter('page')):
        W = float(page.get('width'))
        items = []
        for t in page.iter('text'):
            txt = ''.join(t.itertext())
            if not txt.strip():
                continue
            raw = ET.tostring(t, encoding='unicode')
            items.append(dict(top=float(t.get('top')), left=float(t.get('left')), width=float(t.get('width')),
                              h=float(t.get('height')), text=txt, bold='<b>' in raw, page=pi, W=W))
        # merge pieces on the same line (same column, top within 4px)
        for col in (0, 1):
            ci = [i for i in items if (i['left'] + 2 >= W / 2) == bool(col)]
            ci.sort(key=lambda i: (round(i['top']), i['left']))
            rows = []
            for i in ci:
                if rows and abs(rows[-1][0]['top'] - i['top']) <= 4:
                    rows[-1].append(i)
                else:
                    rows.append([i])
            for r in rows:
                r.sort(key=lambda i: i['left'])
                text = ''
                for k, i in enumerate(r):
                    gap = i['left'] - (r[k - 1]['left'] + r[k - 1]['width']) if k else 0
                    if k and gap > 25:
                        text += '   '
                    elif k and gap > 1.5 and not text.endswith(' ') and not i['text'].startswith(' '):
                        text += ' '
                    text += i['text']
                boldchars = sum(len(i['text'].strip()) for i in r if i['bold'])
                allchars = sum(len(i['text'].strip()) for i in r) or 1
                x0 = r[0]['left']
                x1 = max(i['left'] + i['width'] for i in r)
                colL = W / 2 if col else 0
                out.append(dict(page=pi, col=col, top=r[0]['top'], text=text, t=norm(text),
                                bold=boldchars / allchars > .6, parts=[norm(i['text']) for i in r],
                                lefts=[i['left'] for i in r], x0=x0 - colL, x1=x1 - colL, cw=W / 2))
    return out


def centered(l):
    mid = (l['x0'] + l['x1']) / 2
    return abs(mid - l['cw'] / 2) < l['cw'] * 0.12 and (l['x1'] - l['x0']) < l['cw'] * 0.7


def parse(pdf):
    L = lines_of(pdf)
    d = {}
    p1L = [l for l in L if l['page'] == 0 and l['col'] == 0]
    p1R = [l for l in L if l['page'] == 0 and l['col'] == 1]
    rest = [l for l in L if l['page'] > 0]

    # ---- left column: date, welcome, verse, birthdays
    state = 'start'
    welcome, verse, extra_left = [], [], []
    bdays = []
    for l in p1L:
        t = l['t']
        if state == 'start' and DATE_RE.match(t):
            d['fecha_texto'] = t
            state = 'welcome'
            continue
        if re.match(r'^Feliz\s+Cumplea', t, re.I):
            state = 'bday'
            continue
        if state in ('start', 'welcome') and REF_RE.match(t):
            d['versiculo'] = {'ref': re.sub(r'\s*:\s*', ':', t), 'texto': ''}
            state = 'verse'
            continue
        if state in ('start', 'welcome'):
            welcome.append(t)
        elif state == 'verse':
            verse.append(t)
        elif state == 'bday':
            MON = r'(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)'
            if bdays and re.match(r'^' + MON + r'$', t, re.I) and bdays[-1]['fecha'].endswith(' de'):
                bdays[-1]['fecha'] += ' ' + t
                continue
            m0 = re.match(r'^' + MON + r'\s+(.*)$', t, re.I)
            if bdays and m0 and bdays[-1]['fecha'].endswith(' de'):
                bdays[-1]['fecha'] += ' ' + m0.group(1)
                t = m0.group(2)
            if bdays and re.match(r'^de\s+' + MON + r'$', t, re.I) and re.match(r'^\d{1,2}$', bdays[-1]['fecha']):
                bdays[-1]['fecha'] += ' ' + t
                continue
            m1 = re.match(r'^(.*?\D)\s+(\d{1,2})$', t)
            if m1:
                bdays.append({'nombre': norm(m1.group(1)), 'fecha': m1.group(2)})
                continue
            if bdays and re.match(r'^\d{1,2}\s+de\s+' + MON + r'$', t, re.I) and not bdays[-1]['fecha']:
                bdays[-1]['fecha'] = t
                continue
            m2 = re.match(r'^(.*?)\s+(\d{1,2}\s+de)$', t)
            if m2:
                bdays.append({'nombre': norm(m2.group(1)), 'fecha': m2.group(2)})
                continue
            if re.match(r'^(Hn[oa]s?|Pastor|[A-ZÁÉÍÓÚ][a-záéíóúñ]+)( [A-ZÁÉÍÓÚa-záéíóúñ.\-]+)*$', t) and not re.search(r'\d', t):
                bdays.append({'nombre': t, 'fecha': ''})
                continue
            if len(l['parts']) >= 2 and re.match(r'^\d{1,2}\s+de\s', l['parts'][-1]):
                bdays.append({'nombre': norm(' '.join(l['parts'][:-1])), 'fecha': l['parts'][-1]})
            else:
                m = BDAY_RE.match(t)
                if m:
                    bdays.append({'nombre': norm(m.group(1)), 'fecha': m.group(2)})
                else:
                    extra_left.append(t)
    if welcome:
        d['bienvenida'] = norm(' '.join(welcome))
    if 'versiculo' in d:
        v = norm(' '.join(verse)).strip('“”"\' ')
        d['versiculo']['texto'] = v
    if bdays:
        d['cumpleanos'] = bdays

    # ---- right column (+ any page>0 right/left text that is not the activities)
    lect = None
    anuncios, notas = [], []
    cur = None  # current announcement
    mode = None
    for l in p1R:
        t = l['t']
        if mode is None and not anuncios and BDAY_RE.match(t) and not re.search(r'Lectura', t):
            m = BDAY_RE.match(t)
            d.setdefault('cumpleanos', bdays)
            bdays.append({'nombre': norm(m.group(1)), 'fecha': m.group(2)})
            continue
        if re.search(r'Lectura\s+B[ií]blica', t, re.I):
            lect = {'titulo': '', 'dias': []}
            mode = 'lect'
            continue
        m = DAY_RE.match(t)
        if mode == 'lect' and m and not l['bold'] or (mode == 'lect' and m and len(lect['dias']) < 7 and not centered(l)):
            day = m.group(1).capitalize()
            lect['dias'].append({'dia': day, 'texto': norm(m.group(2))})
            continue
        if mode == 'lect' and not lect['dias'] and not lect['titulo']:
            lect['titulo'] = t
            continue
        if re.match(r'^(Nota|\*?\s*Limpieza|Guarder[ií]a|\*)', t, re.I):
            notas.append(t)
            mode = 'nota'
            cur = None
            continue
        is_title = centered(l) and l['x0'] > 50 and len(t) < 60 and not t.endswith(('.', ',', ';')) and t[:1].isupper() and not DAY_RE.match(t)
        if is_title and not (mode == 'lect' and lect and len(lect['dias']) < 7 and not lect['dias']):
            cur = {'titulo': t, 'texto': ''}
            anuncios.append(cur)
            mode = 'anuncio'
            continue
        if mode == 'lect' and lect['dias'] and len(lect['dias']) < 8 and not anuncios:
            # wrapped day line
            lect['dias'][-1]['texto'] = norm(lect['dias'][-1]['texto'] + ' ' + t)
            continue
        if mode == 'anuncio' and cur is not None:
            cur['texto'] = norm(cur['texto'] + ' ' + t)
        elif mode == 'nota' and notas:
            notas[-1] = norm(notas[-1] + ' ' + t)
        else:
            anuncios.append({'titulo': '', 'texto': t}) if not anuncios or anuncios[-1]['titulo'] else None
            if anuncios and not anuncios[-1]['titulo']:
                anuncios[-1]['texto'] = norm((anuncios[-1]['texto'] + ' ' + t) if anuncios[-1]['texto'] != t else t)
            cur = anuncios[-1]
            mode = 'anuncio'
    if lect:
        d['lectura'] = lect
    if anuncios:
        d['anuncios'] = anuncios
    # tidy notes: split "Nota: ..." and make them read naturally
    if notas:
        d['notas'] = [re.sub(r'^Nota\s*:\s*', '', n).strip('* ').replace('*', '').strip() for n in notas]

    # ---- activities (usually page 2, left column)
    act, curday = [], None
    other = []
    in_act = False
    for l in rest:
        t = l['t']
        if re.match(r'^Actividades', t, re.I):
            in_act = True
            continue
        if not in_act:
            other.append(l)
            continue
        if re.match(r'^Pastor\b', t):
            in_act = False
            continue
        if t.capitalize() in ('Domingo', 'Lunes', 'Martes', 'Miércoles', 'Miercoles', 'Jueves', 'Viernes', 'Sábado', 'Sabado'):
            curday = {'dia': t.capitalize(), 'items': []}
            act.append(curday)
            continue
        m = re.match(r'^(.*?)[\s.…·_]{3,}\s*(\d.*)$', t)
        if m and curday is not None:
            hora = re.sub(r'\s*:\s*', ':', m.group(2)).replace(' am', ' a.m.').replace(' pm', ' p.m.')
            curday['items'].append({'nombre': norm(m.group(1)).rstrip('.…'), 'hora': hora})
    if act:
        d['actividades'] = act
    # text on later pages before the activities: notes, or the end of the last announcement
    notas2 = d.setdefault('notas', [])
    stray = []
    note_on = False
    for t in [l['t'] for l in other] + ['__LEFT__'] + extra_left:
        if t == '__LEFT__':
            note_on = False
            continue
        if re.search(r'Pastor|Green St|Dodge Ave|Wichita, ?KS|Sitio Web|Correo|@|Pibfwichita|^\(?316\)?', t, re.I):
            continue
        if re.match(r'^(Nota|NOTA|\*?\s*Limpieza|Guarder[ií]a|Si gustan servir)', t):
            notas2.append(re.sub(r'^Nota\s*:\s*', '', t, flags=re.I).replace('*', '').strip())
            note_on = True
        elif note_on:
            notas2[-1] = norm(notas2[-1] + ' ' + t.replace('*', ''))
        elif d.get('anuncios'):
            d['anuncios'][-1]['texto'] = norm(d['anuncios'][-1]['texto'] + ' ' + t)
        else:
            stray.append(t)
    extra_left = []
    if not notas2:
        d.pop('notas')
    if stray:
        d['_otros'] = stray
    if extra_left:
        d['_izq'] = extra_left
    return d


if __name__ == '__main__':
    print(json.dumps(parse(sys.argv[1]), ensure_ascii=False, indent=1))
