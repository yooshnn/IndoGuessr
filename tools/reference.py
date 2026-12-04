"""Hand-kept reference tables: how the game groups Indonesia, and facts about provinces and
regencies that do not come from the source datasets. Codes are BPS codes (province 2 digits,
regency 4 digits) unless a name says otherwise."""

# ---- islands: the groups on the title map and in the area picker, in display order ----
ISLANDS = {
    'sumatra': 'Sumatra',
    'java': 'Java',
    'bali': 'Bali',
    'nusa': 'Nusa Tenggara',
    'kalimantan': 'Kalimantan',
    'sulawesi': 'Sulawesi',
    'maluku': 'North Maluku',
}

# ---- regions: the areas a player picks and the unit every hint statistic is counted in ----
# A region is a set of whole provinces, or (in Nusa Tenggara, where one province spans
# several islands) a set of regencies. Small provinces are merged into a neighbour only
# where the merge does not hide a different placename pattern (checked in research).
# id: (English name, Korean name, island, provinces, regencies)
REGIONS = {
    'aceh':      ('Aceh', '아체', 'sumatra', [11], []),
    'sumut':     ('North Sumatra', '북수마트라', 'sumatra', [12], []),
    'sumbar':    ('West Sumatra', '서수마트라', 'sumatra', [13], []),
    'riau':      ('Riau', '리아우', 'sumatra', [14, 21], []),
    'jambi':     ('Jambi', '잠비', 'sumatra', [15], []),
    'sumsel':    ('South Sumatra', '남수마트라', 'sumatra', [16], []),
    'babel':     ('Bangka Belitung', '방카 블리퉁', 'sumatra', [19], []),
    'bengkulu':  ('Bengkulu', '븡쿨루', 'sumatra', [17], []),
    'lampung':   ('Lampung', '람풍', 'sumatra', [18], []),
    'banten':    ('Banten', '반텐', 'java', [36], []),
    'jabar':     ('West Java', '서자바', 'java', [32, 31], []),
    'jateng':    ('Central Java', '중부 자바', 'java', [33], []),
    'diy':       ('Yogyakarta', '욕야카르타', 'java', [34], []),
    'jatim':     ('East Java', '동부 자바', 'java', [35], []),
    'bali':      ('Bali', '발리', 'bali', [51], []),
    'lombok':    ('Lombok', '롬복', 'nusa', [], [5201, 5202, 5203, 5208, 5271]),
    'sumbawa':   ('Sumbawa', '숨바와', 'nusa', [], [5204, 5205, 5206, 5207, 5272]),
    'sumba':     ('Sumba', '숨바', 'nusa', [], [5301, 5302, 5316, 5317]),
    'flores':    ('Flores', '플로레스', 'nusa', [], [5309, 5310, 5311, 5312, 5313, 5315, 5318, 5319]),
    'timor':     ('Timor', '티모르', 'nusa', [], [5303, 5304, 5305, 5306, 5321, 5371]),
    'kalbar':    ('West Kalimantan', '서칼리만탄', 'kalimantan', [61], []),
    'kalteng':   ('Central Kalimantan', '중부 칼리만탄', 'kalimantan', [62], []),
    'kalsel':    ('South Kalimantan', '남칼리만탄', 'kalimantan', [63], []),
    'kaltim':    ('East Kalimantan', '동칼리만탄', 'kalimantan', [64, 65], []),
    'sulut':     ('North Sulawesi', '북술라웨시', 'sulawesi', [71], []),
    'gorontalo': ('Gorontalo', '고론탈로', 'sulawesi', [75], []),
    'sulteng':   ('Central Sulawesi', '중부 술라웨시', 'sulawesi', [72], []),
    'sulbar':    ('West Sulawesi', '서술라웨시', 'sulawesi', [76], []),
    'sulsel':    ('South Sulawesi', '남술라웨시', 'sulawesi', [73], []),
    'sultra':    ('Southeast Sulawesi', '남동 술라웨시', 'sulawesi', [74], []),
    'malut':     ('North Maluku', '북말루쿠', 'maluku', [82], []),
}

# Regions that share a land border or a narrow strait. Hint statistics may group up to three
# connected regions, since neighbours tend to share languages.
ADJACENT = {
    'aceh': ['sumut'], 'sumut': ['aceh', 'sumbar', 'riau'], 'sumbar': ['sumut', 'riau', 'jambi', 'bengkulu'],
    'riau': ['sumut', 'sumbar', 'jambi', 'babel'], 'jambi': ['riau', 'sumbar', 'sumsel', 'bengkulu'],
    'sumsel': ['jambi', 'bengkulu', 'lampung', 'babel'], 'babel': ['sumsel', 'riau'],
    'bengkulu': ['sumbar', 'jambi', 'sumsel', 'lampung'], 'lampung': ['sumsel', 'bengkulu', 'banten'],
    'banten': ['lampung', 'jabar'], 'jabar': ['banten', 'jateng'], 'jateng': ['jabar', 'diy', 'jatim'],
    'diy': ['jateng'], 'jatim': ['jateng', 'bali'], 'bali': ['jatim', 'lombok'], 'lombok': ['bali', 'sumbawa'],
    'sumbawa': ['lombok', 'flores', 'sumba'], 'flores': ['sumbawa', 'sumba', 'timor'], 'sumba': ['flores', 'sumbawa'],
    'timor': ['flores'], 'kalbar': ['kalteng'], 'kalteng': ['kalbar', 'kalsel', 'kaltim'], 'kalsel': ['kalteng', 'kaltim'],
    'kaltim': ['kalteng', 'kalsel'], 'sulut': ['gorontalo', 'malut'], 'gorontalo': ['sulut', 'sulteng'],
    'sulteng': ['gorontalo', 'sulbar', 'sulsel', 'sultra'], 'sulbar': ['sulteng', 'sulsel'],
    'sulsel': ['sulbar', 'sulteng', 'sultra'], 'sultra': ['sulsel', 'sulteng'], 'malut': ['sulut'],
}

# ---- provinces: official name, short form used on signs ('' if none), Korean name,
# and the regional development bank whose name carries the province ('' if it does not) ----
PROVINCES = {
    11: ('Aceh', '', '아체', 'Bank Aceh Syariah'),
    12: ('Sumatera Utara', 'Sumut', '북수마트라', 'Bank Sumut'),
    13: ('Sumatera Barat', 'Sumbar', '서수마트라', ''),
    14: ('Riau', '', '리아우', ''),
    15: ('Jambi', '', '잠비', 'Bank Jambi'),
    16: ('Sumatera Selatan', 'Sumsel', '남수마트라', 'Bank Sumsel Babel'),
    17: ('Bengkulu', '', '븡쿨루', 'Bank Bengkulu'),
    18: ('Lampung', '', '람풍', 'Bank Lampung'),
    19: ('Kepulauan Bangka Belitung', 'Babel', '방카 블리퉁', ''),
    21: ('Kepulauan Riau', 'Kepri', '리아우 제도', 'Bank Riau Kepri Syariah'),
    31: ('DKI Jakarta', 'DKI', '자카르타', ''),
    32: ('Jawa Barat', 'Jabar', '서자바', ''),
    33: ('Jawa Tengah', 'Jateng', '중부 자바', 'Bank Jateng'),
    34: ('DI Yogyakarta', 'DIY', '욕야카르타', ''),
    35: ('Jawa Timur', 'Jatim', '동부 자바', 'Bank Jatim'),
    36: ('Banten', '', '반텐', 'Bank Banten'),
    51: ('Bali', '', '발리', 'BPD Bali'),
    52: ('Nusa Tenggara Barat', 'NTB', '서누사틍가라', 'Bank NTB Syariah'),
    53: ('Nusa Tenggara Timur', 'NTT', '동누사틍가라', 'Bank NTT'),
    61: ('Kalimantan Barat', 'Kalbar', '서칼리만탄', 'Bank Kalbar'),
    62: ('Kalimantan Tengah', 'Kalteng', '중부 칼리만탄', 'Bank Kalteng'),
    63: ('Kalimantan Selatan', 'Kalsel', '남칼리만탄', 'Bank Kalsel'),
    64: ('Kalimantan Timur', 'Kaltim', '동칼리만탄', ''),
    65: ('Kalimantan Utara', 'Kaltara', '북칼리만탄', ''),
    71: ('Sulawesi Utara', 'Sulut', '북술라웨시', ''),
    72: ('Sulawesi Tengah', 'Sulteng', '중부 술라웨시', 'Bank Sulteng'),
    73: ('Sulawesi Selatan', 'Sulsel', '남술라웨시', ''),
    74: ('Sulawesi Tenggara', 'Sultra', '남동 술라웨시', 'Bank Sultra'),
    75: ('Gorontalo', '', '고론탈로', ''),
    76: ('Sulawesi Barat', 'Sulbar', '서술라웨시', ''),
    82: ('Maluku Utara', 'Malut', '북말루쿠', ''),
}

# ---- main religion per regency, for the worship-place sign:
# I Islam (default), H Hindu, K Catholic, P Protestant, X mixed. Only regencies we are sure about.
RELIGION = {}
for _rel, _codes in {
    'H': [5101, 5102, 5103, 5104, 5105, 5106, 5107, 5108, 5171],
    'P': [1201, 1214, 1224, 1225, 1278, 1205, 1206, 1215, 1217, 1211, 1210, 5303, 5304, 5307, 5314, 5320, 5371,
          5301, 5302, 5316, 5317, 7102, 7105, 7106, 7109, 7171, 7172, 7173, 7204, 7212, 7318, 7326, 7603, 6211, 8205],
    'K': [5308, 5309, 5310, 5311, 5312, 5313, 5315, 5318, 5319, 5305, 5306, 5321, 6103, 6105, 6109, 6107, 6102],
    'X': [1216, 1204, 1271, 1209, 1273, 7111, 6110, 6108, 6212, 6205, 6213, 6209, 8201],
}.items():
    for _c in _codes:
        RELIGION[_c] = _rel

# ---- what a village is called, fixed by regional law. Regencies (not cities) listed here use the
# local word; every other regency uses 'desa' and every city 'kelurahan'. ----
UNIT_REGENCIES = {
    'gampong': [1103, 1105, 1107, 1108, 1109, 1110, 1111, 1112, 1115, 1116, 1118],
    'nagari': [1302, 1303, 1304, 1305, 1306, 1307, 1308, 1309, 1310, 1311, 1312],   # West Sumatra except Mentawai (1301)
    'nagori': [1209],                                                               # Simalungun
    'pekon': [1801, 1802, 1810, 1813],
    'tiuh': [1812],                                                                 # Tulang Bawang Barat
    'kalurahan': [3401, 3402, 3403, 3404],
    'lembang': [7318, 7326],                                                        # Tana Toraja, Toraja Utara
    'adat': [5101, 5102, 5103, 5104, 5105, 5106, 5107, 5108],                       # Bali
}

# ---- province shapes in the map source (provinces.geojson) by slug ----
GEO_SLUG = {
    'special-region-of-aceh': 11, 'north-sumatera': 12, 'west-sumatera': 13, 'riau': 14,
    'jambi': 15, 'south-sumatera': 16, 'bengkulu': 17, 'lampung': 18,
    'bangka-belitung-islands': 19, 'riau-islands': 21,
    'jakarta-special-capital-region': 31, 'west-java': 32, 'central-java': 33,
    'special-region-of-yogyakarta': 34, 'east-java': 35, 'banten': 36,
    'bali': 51, 'west-nusa-tenggara': 52, 'east-nusa-tenggara': 53,
    'west-kalimantan': 61, 'central-kalimantan': 62, 'south-kalimantan': 63, 'east-kalimantan': 64,
    'north-sulawesi': 71, 'central-sulawesi': 72, 'south-sulawesi': 73,
    'southeast-sulawesi': 74, 'gorontalo': 75, 'west-sulawesi': 76,
    'north-maluku': 82,
}


def region_of(regency):
    """Region id of a BPS regency code, or None if the game does not cover it."""
    for rid, (_, _, _, provs, regs) in REGIONS.items():
        if regency in regs or regency // 100 in provs:
            return rid
    return None


def unit_of(regency, is_city):
    if is_city:
        return 'kelurahan'
    for unit, codes in UNIT_REGENCIES.items():
        if regency in codes:
            return unit
    return 'desa'
