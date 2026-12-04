"""Sign database: per regency (kab) phone area code, majority religion and church
denomination; per district (kec) all village names and nearby district seats with
distances. Feeds realistic Street View sign templates."""
import csv, glob, json, math, re, sys
from collections import defaultdict

CSV, WB, LOCS, OUT = sys.argv[1:5]

# ---- phone area codes (primary code per regency). Source: id.wikipedia "Daftar kode telepon di
# Indonesia"; gaps filled by hand. Regencies split across codes get the code of their main town.
PHONE = {}
def P(prov, spec):
    for part in spec.split():
        k, v = part.split('=')
        for x in k.split(','):
            PHONE[prov * 100 + int(x)] = v
P(11, '2=0658 3=0656 4=0629 5=0646 8=0651 11=0645 14=0641 71=0651 73=0641 74=0645 75=0627')
P(12, '1=0639 2=0636 3=0634 4=0631 5=0633 6=0632 7=0624 8=0623 9=0622 10=0627 11=0628 12=061 13=061 14=0630 15=0633 '
      '16=0627 17=0626 18=0621 19=0622 20=0635 21=0636 22=0624 23=0624 24=0639 25=0639 71=0631 72=0623 73=0622 74=0621 '
      '75=061 76=061 77=0634 78=0639')
P(13, '2=0756 3=0755 4=0754 5=0752 6=0751 7=0752 8=0752 9=0753 10=0755 11=0754 12=0753 71=0751 72=0755 73=0754 74=0752 '
      '75=0752 76=0752 77=0751')
P(14, '1=0760 2=0769 3=0768 4=0761 5=0764 6=0762 7=0762 8=0766 9=0767 71=0761')
P(15, '1=0748 2=0746 3=0745 4=0743 5=0741 6=0740 7=0742 8=0744 9=0747 71=0741 72=0748')
P(16, '1=0735 2=0712 3=0734 4=0731 5=0733 6=0714 7=0711 8=0735 9=0735 10=0711 11=0702 12=0713 13=0733 71=0711 72=0713 '
      '73=0730 74=0733')
P(17, '1=0739 2=0732 3=0737 4=0739 5=0736 6=0737 7=0738 8=0732 9=0736 71=0736')
P(18, '1=0728 2=0722 3=0727 4=0725 5=0725 6=0724 7=0723 8=0726 9=0721 10=0729 11=0726 12=0726 13=0728 71=0721 72=0725')
P(19, '1=0717 2=0719 3=0716 4=0718 5=0718 6=0719 71=0717')
P(21, '1=0777 2=0771 71=0778 72=0771')
P(31, '71,72,73,74,75=021')
P(32, '1=0251 2=0266 3=0263 4=022 5=0262 6=0265 7=0265 8=0232 9=0231 10=0233 11=0261 12=0234 13=0260 14=0264 15=0267 '
      '16=021 17=022 18=0265 71=0251 72=0266 73=022 74=0231 75=021 76=021 77=022 78=0265 79=0265')
P(33, '1=0282 2=0281 3=0281 4=0286 5=0287 6=0275 7=0286 8=0293 9=0276 10=0272 11=0271 12=0273 13=0271 14=0271 15=0292 '
      '16=0296 17=0295 18=0295 19=0291 20=0291 21=0291 22=0298 23=0293 24=0294 25=0285 26=0285 27=0284 28=0283 29=0283 '
      '71=0293 72=0271 73=0298 74=024 75=0285 76=0283')
P(34, '1,2,3,4,71=0274')
P(35, '1=0357 2=0352 3=0355 4=0355 5=0342 6=0354 7=0341 8=0334 9=0331 10=0333 11=0332 12=0338 13=0335 14=0343 15=031 '
      '16=0321 17=0321 18=0358 19=0351 20=0351 21=0351 22=0353 23=0356 24=0322 25=031 26=031 27=0323 28=0324 29=0328 '
      '71=0354 72=0342 73=0341 74=0335 75=0343 77=0351 78=031 79=0341')
P(36, '1=0253 2=0252 3=021 4=0254 71=021 72=0254 73=0254 74=021')
P(51, '1=0365 2=0361 3=0361 4=0361 5=0366 6=0366 7=0363 8=0362 71=0361')
P(52, '1=0370 2=0370 3=0376 4=0371 5=0373 6=0374 7=0372 8=0370 71=0370 72=0374')
P(53, '1,2,16,17=0387 3,14,20,71=0380 4,5=0388 6,21=0389 7=0386 8,9=0383 10=0382 11=0381 12,18=0384 13,15,19=0385')
P(61, '1=0562 2=0562 3=0563 4=0561 5=0564 6=0534 7=0565 8=0567 9=0564 10=0568 11=0535 12=0561 71=0561 72=0562')
P(62, '1=0532 2=0531 3=0513 4=0525 5=0519 6=0532 7=0532 8=0538 9=0536 10=0513 11=0537 12=0526 13=0528 71=0536')
P(63, '1=0512 2=0518 3=0511 4=0511 5=0517 6=0517 7=0517 8=0527 9=0526 10=0518 11=0526 71=0511 72=0511')
P(64, '1=0543 3=0541 5=0554 9=0542 71=0542 72=0541 74=0548')
P(65, '1=0553 2=0552 3=0552 4=0556 71=0551')
P(71, '1=0434 2=0431 5=0430 6=0431 7=0434 9=0431 10=0434 11=0434 71=0431 72=0438 73=0431 74=0434')
P(72, '1=0462 2=0461 3=0409 4=0452 5=0457 6=0453 7=0445 8=0450 9=0464 10=0451 11=0462 12=0465 71=0451')
P(73, '1=0414 2=0413 3=0413 4=0419 5=0418 6=0411 7=0482 8=0411 9=0410 10=0427 11=0481 12=0484 13=0485 14=0421 15=0421 '
      '16=0420 17=0471 18=0423 22=0473 24=0474 26=0423 71=0411 72=0421 73=0471')
P(74, '1=0402 2=0403 3=0408 4=0405 5=0408 6=0408 8=0405 9=0402 10=0408 11=0405 13=0403 14=0402 15=0402 71=0401 72=0402')
P(75, '1=0443 2=0435 3=0443 4=0435 5=0435 71=0435')
P(76, '1=0422 2=0428 3=0428 4=0426 5=0424 6=0426')
P(82, '1=0922 5=0924 71=0921 72=0921')

# ---- majority religion per regency: I Islam (default), H Hindu, K Catholic, P Protestant, X mixed.
# Hand-made from well-known patterns; only regencies we are fairly sure about are tagged.
REL, CHURCH = {}, {}
def R(codes, rel, church=None):
    for c in codes:
        REL[c] = rel
        if church:
            CHURCH[c] = church
R([5101, 5102, 5103, 5104, 5105, 5106, 5107, 5108, 5171], 'H')
R([1201, 1214, 1224, 1225, 1278], 'P', 'BNKP')
R([1205, 1206, 1215, 1217], 'P', 'HKBP')
R([1211], 'P', 'GBKP')
R([1210], 'P', 'GKPPD')
R([1216], 'X', 'GKPPD')
R([1204, 1271], 'X', 'HKBP')
R([1209, 1273], 'X', 'GKPS')
R([5308, 5309, 5310, 5311, 5312, 5313, 5315, 5318, 5319, 5305, 5306, 5321], 'K', 'KATOLIK')
R([5303, 5304, 5307, 5314, 5320, 5371], 'P', 'GMIT')
R([5301, 5302, 5316, 5317], 'P', 'GKS')
R([7102, 7105, 7106, 7109, 7171, 7172, 7173], 'P', 'GMIM')
R([7111], 'X', 'GMIBM')
R([7204, 7212], 'P', 'GKST')
R([7318, 7326], 'P', 'TORAJA')
R([7603], 'P', 'GTM')
R([6103, 6105, 6109, 6107, 6102], 'K', 'KATOLIK')
R([6110, 6108], 'X', 'KATOLIK')
R([6211], 'P', 'GKE')
R([6212, 6205, 6213, 6209], 'X', 'GKE')
R([8205], 'P', 'GMIH')
R([8201], 'X', 'GMIH')

# ---- names ----
def norm(s):
    return re.sub(r'[^A-Z0-9]', '', s.upper().replace("\\'", "'").replace("''", "'"))
def title(s):
    s = re.sub(r'\s+', ' ', s.strip())
    return ' '.join(w[:1].upper() + w[1:].lower() if not re.fullmatch(r'[IVX]+', w) else w for w in s.split(' '))

regs = {int(r[0]): r[2] for r in csv.reader(open(f'{CSV}/regencies.csv'))}
dist_by, dists = defaultdict(list), {}
for r in csv.reader(open(f'{CSV}/districts.csv')):
    code, reg, name = int(r[0]), int(r[1]), r[2]
    dists[code] = (reg, name)
    dist_by[(reg, norm(name))].append(code)
vills = defaultdict(list)
for r in csv.reader(open(f'{CSV}/villages.csv')):
    vills[int(r[1])].append(title(re.sub(r'^(KELURAHAN|DESA) ', '', r[2])))

# ---- district seats (centroids) for direction / route signs ----
ROW = re.compile(r"^\s*\('([\d.]+)','((?:[^'\\]|\\.|'')*)',(-?[\d.]+),(-?[\d.]+)")
cent = {}
for f in glob.glob(f'{WB}/db/kec/*.sql'):
    for line in open(f, encoding='utf-8'):
        m = ROW.match(line)
        if m:
            cent[m.group(1)] = (title(m.group(2).replace("\\'", "'")), float(m.group(3)), float(m.group(4)))
by_prov = defaultdict(list)
for k, v in cent.items():
    by_prov[k[:2]].append((k, *v))
def km(a, b):
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))

locs = json.load(open(LOCS))['locs']
kab_out, kec_out = {}, {}
for l in locs:
    breg, kabname, kind, kecname, kcode = l[5], l[6], l[7], l[8], l[10]
    if breg not in kab_out:
        kab_out[breg] = dict(name=kabname, kind=kind, region=l[4], phone=PHONE.get(breg),
                             rel=REL.get(breg, 'I'), church=CHURCH.get(breg))
    if kcode in kec_out:
        continue
    dc = dist_by.get((breg, norm(kecname)))
    v = sorted(set(vills[dc[0]])) if dc else []
    near = []
    if kcode in cent:
        me = cent[kcode][1:]
        cand = sorted(((km(me, c[2:]), c[1]) for c in by_prov[kcode[:2]] if c[0] != kcode), key=lambda x: x[0])
        near = [[n, round(d)] for d, n in cand if 4 <= d <= 45][:4]
    kec_out[kcode] = dict(name=kecname, reg=breg, villages=v, near=near)

db = dict(kab={str(k): v for k, v in kab_out.items()}, kec=kec_out,
          church_names=dict(
              BNKP='BNKP Jemaat {v}', HKBP='HKBP {v}', GBKP='GBKP Runggun {v}', GKPPD='GKPPD {v}', GKPS='GKPS {v}',
              GMIT='GMIT Jemaat {v}', GKS='Gereja Kristen Sumba Jemaat {v}', GMIM='GMIM Jemaat {v}',
              GMIBM='GMIBM Jemaat {v}', GKST='GKST Jemaat {v}', TORAJA='Gereja Toraja Jemaat {v}',
              GTM='Gereja Toraja Mamasa Jemaat {v}', GKE='GKE Jemaat {v}', GMIH='GMIH Jemaat {v}',
              KATOLIK='Gereja Katolik Stasi {v}'))
json.dump(db, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
import os
nv = sum(len(k['villages']) for k in kec_out.values())
print('kab', len(kab_out), 'with phone', sum(1 for k in kab_out.values() if k['phone']),
      '| rel', {r: sum(1 for k in kab_out.values() if k['rel'] == r) for r in 'IHKPX'},
      '| kec', len(kec_out), 'with villages', sum(1 for k in kec_out.values() if k['villages']), 'villages', nv,
      'with near', sum(1 for k in kec_out.values() if k['near']), '| KB', os.path.getsize(OUT) // 1024)
