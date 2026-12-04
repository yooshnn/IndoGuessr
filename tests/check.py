"""Checks the built game in a headless browser (needs: pip install playwright; playwright install chromium).

  python3 tests/check.py [--shots DIR]

1. Question generation over every location, four times: no clue points to another region,
   and every name on a sign is a real name of that location.
2. Result screen on two phone sizes: NEXT stays on screen, a long explanation scrolls, tapping a
   region name zooms the map. Screenshots go to --shots."""
import argparse, asyncio, mimetypes, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOOK = ("window.__t={ready:()=>!!P,rows:()=>P.locations.rows,question:row=>makeQ(row),place:row=>placeAt(row),"
        "only:f=>{P.locations.rows=P.locations.rows.filter(f)},districtName:c=>P.districts[c].name};\n")


def test_page():
    s = open(f'{ROOT}/index.html', encoding='utf-8').read()
    assert '// ==== start ====' in s
    path = f'{ROOT}/.check.html'   # beside index.html, so data/ resolves as in the game
    open(path, 'w', encoding='utf-8').write(s.replace('// ==== start ====', HOOK + '// ==== start ===='))
    return '.check.html'


async def serve(route):
    rel = route.request.url.split('/game/', 1)[1].split('?')[0]
    f = os.path.join(ROOT, rel)
    if os.path.isfile(f):
        await route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    else:
        await route.fulfill(status=404, body='')


async def open_page(p, page, w=390, h=844):
    b = await p.chromium.launch()
    pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.route('http://game.test/game/**', serve)
    await pg.goto(f'http://game.test/game/{page}')
    await pg.wait_for_function('window.__t && window.__t.ready()')
    return b, pg, errors


async def questions(p, page):
    b, pg, errors = await open_page(p, page)
    r = await pg.evaluate('''()=>{const t=window.__t;let n=0,away=0,fake=0,rows=0;
      for(let rep=0;rep<4;rep++)for(const row of t.rows()){const q=t.question(row),pl=t.place(row);n++;
        for(const c of q.clues){if(c.regs&&!c.regs.includes(q.region))away++;if(c.pct!=null)rows++}
        if(q.shown.kab&&!q.main.concat(q.pre).some(s=>s[0].includes(pl.regency.name)))fake++;
        if(q.shown.kec&&q.shown.kec!==pl.district.name)fake++;
        if(q.shown.desa&&!pl.district.villages.includes(q.shown.desa))fake++;
        for(const nb of q.shown.near)if(!pl.district.near.some(c=>t.districtName(c)===nb))fake++;}
      return {n,away,fake,rows}}''')
    await b.close()
    ok = r['away'] == 0 and r['fake'] == 0 and not errors
    print(f"questions: {r['n']} made, {r['rows']} hint rows, pointing away {r['away']}, wrong names {r['fake']},",
          f"errors {len(errors)} -> {'OK' if ok else 'FAIL'}")
    return ok


async def screens(p, page, w, h, shots):
    b, pg, errors = await open_page(p, page, w, h)
    # rounds whose sign carries at least two hints, so the explanation is long
    await pg.evaluate("()=>window.__t.only(row=>window.__t.question(row).clues.filter(c=>c.pct!=null).length>=2)")
    await pg.click('[data-m="learn"]')
    await pg.click('#start')
    await pg.wait_for_selector('#guess:not([hidden])')
    box = await pg.locator('#map').bounding_box()
    bad = 0
    for i in range(6):
        await pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5)
        await pg.click('#guess')
        await pg.wait_for_timeout(1300)
        if i == 0:   # stretch the explanation: it must scroll while NEXT stays on screen
            await pg.evaluate("()=>{const c=document.getElementById('clue'),r=c.querySelector('.cl:last-child');"
                              "for(let k=0;k<6;k++)c.appendChild(r.cloneNode(true));dispatchEvent(new Event('resize'))}")
            await pg.wait_for_timeout(200)
        state = await pg.evaluate("()=>{const n=document.getElementById('next').getBoundingClientRect(),c=document.getElementById('clue');"
                                  "return {next:n.bottom<=innerHeight+1,scroll:c.scrollHeight>c.clientHeight}}")
        if not state['next'] or (i == 0 and not state['scroll']):
            bad += 1
        if shots and i == 1:
            await pg.screenshot(path=f'{shots}/result_{w}x{h}.png')
            await pg.click('#clue .rg')
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=f'{shots}/zoom_{w}x{h}.png')
        await pg.click('#next')
        await pg.wait_for_timeout(500)
    await b.close()
    ok = bad == 0 and not errors
    print(f'screen {w}x{h}: {bad} bad rounds, errors {errors[:2]} -> {"OK" if ok else "FAIL"}')
    return ok


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shots')
    a = ap.parse_args()
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
    page = test_page()
    try:
        async with async_playwright() as p:
            results = [await questions(p, page)]
            for w, h in [(390, 844), (360, 720)]:
                results.append(await screens(p, page, w, h, a.shots))
    finally:
        os.remove(f'{ROOT}/{page}')
    raise SystemExit(0 if all(results) else 1)


asyncio.run(main())
