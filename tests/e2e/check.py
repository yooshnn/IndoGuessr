"""Plays the built site (dist/) in a headless browser, like a player would.

  npm run build && python3 tests/e2e/check.py [--dist DIR] [--shots DIR]

Needs: pip install playwright; playwright install chromium.
Checks on two phone sizes, in study and play mode: rounds start and finish without page errors,
NEXT stays on screen even when the explanation is long (the card scrolls instead), tapping a
region tag outlines it on the map, the area picker and HOME work, and play mode reaches GAME OVER.
Question rules themselves are unit-tested (npm test)."""
import argparse, asyncio, mimetypes, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def server(dist):
    async def serve(route):
        url = route.request.url
        if not url.startswith('http://site.test/'):
            return await route.abort()   # no network: fonts and Street View stay out
        f = os.path.join(dist, url[len('http://site.test/'):].split('?')[0] or 'index.html')
        if os.path.isfile(f):
            await route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        else:
            await route.fulfill(status=404, body='')
    return serve


async def open_site(p, dist, w, h):
    b = await p.chromium.launch()
    pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.route('**/*', server(dist))
    await pg.goto('http://site.test/index.html')
    await pg.wait_for_selector('#start:not([disabled])')
    return b, pg, errors


async def guess(pg):
    box = await pg.locator('#map').bounding_box()
    await pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5)
    await pg.click('#guess')
    await pg.wait_for_timeout(1400)


async def study(p, dist, w, h, shots):
    b, pg, errors = await open_site(p, dist, w, h)
    problems = []
    # area picker: pick Java only, then everything again
    await pg.click('#openWhere')
    await pg.click('.wbtns button:nth-child(2)')   # NONE
    if await pg.locator('#start').text_content() != 'PICK A REGION':
        problems.append('NONE did not empty the picker')
    await pg.click('.wbtns button:nth-child(1)')
    await pg.click('#closeWhere')
    await pg.click('[data-m="learn"]')
    await pg.click('#start')
    await pg.wait_for_selector('#guess:not([hidden])')
    zoomed = stretched = False
    for i in range(40):   # hints are on about a third of signs; keep going until one has a region tag
        if zoomed and stretched and i >= 8:
            break
        await guess(pg)
        if not stretched:   # a long explanation scrolls inside the card; NEXT stays on screen
            await pg.evaluate("()=>{const c=document.getElementById('clue'),r=c.querySelector('.cl:last-child')||c.firstElementChild;"
                              "for(let k=0;k<20;k++)c.appendChild(r.cloneNode(true));dispatchEvent(new Event('resize'))}")
            await pg.wait_for_timeout(200)
            if not await pg.evaluate("()=>document.getElementById('clue').scrollHeight>document.getElementById('clue').clientHeight"):
                problems.append('long explanation does not scroll')
            stretched = True
            if shots:
                await pg.screenshot(path=f'{shots}/long_{w}x{h}.png')
        if not await pg.evaluate("()=>document.getElementById('next').getBoundingClientRect().bottom<=innerHeight+1"):
            problems.append(f'NEXT off screen in round {i + 1}')
        if not zoomed and await pg.locator('#clue .rg').count():
            if shots:
                await pg.screenshot(path=f'{shots}/result_{w}x{h}.png')
            # a tag can wrap over two lines; tap its first line, as a finger would
            r = await pg.evaluate("()=>{const b=document.querySelector('#clue .tap-row .chipk').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}")
            await pg.mouse.click(*r)
            await pg.wait_for_timeout(900)
            if not await pg.locator('#map .hl').count():
                problems.append('region tag did not outline anything')
            if shots:
                await pg.screenshot(path=f'{shots}/zoom_{w}x{h}.png')
            zoomed = True
        await pg.click('#next')
        await pg.wait_for_timeout(500)
    if not zoomed:
        problems.append('no round with a region tag in 40 rounds')
    await pg.click('#home')
    if not await pg.locator('#title:not([hidden])').count():
        problems.append('HOME did not return to the title')
    await b.close()
    return report(f'study {w}x{h}', problems, errors)


async def play(p, dist, w, h, shots):
    b, pg, errors = await open_site(p, dist, w, h)
    problems = []
    await pg.click('[data-m="game"]')
    await pg.click('#start')
    await pg.wait_for_selector('#guess:not([hidden])')
    for i in range(30):
        # guess far away (top-left corner of the map) to lose HP fast
        box = await pg.locator('#map').bounding_box()
        await pg.mouse.click(box['x'] + 12, box['y'] + 12)
        await pg.click('#guess')
        await pg.wait_for_timeout(1400)
        if await pg.locator('#next').text_content() == 'RESULTS':
            await pg.click('#next')
            await pg.wait_for_timeout(300)
            break
        await pg.click('#next')
        await pg.wait_for_timeout(400)
    if not await pg.locator('#overOv:not([hidden])').count():
        problems.append('play mode never reached GAME OVER')
    elif shots:
        await pg.screenshot(path=f'{shots}/over_{w}x{h}.png')
    await b.close()
    return report(f'play {w}x{h}', problems, errors)


def report(name, problems, errors):
    ok = not problems and not errors
    print(f'{name}: {"OK" if ok else "FAIL"}', *(f'\n  - {x}' for x in problems + errors[:3]))
    return ok


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dist', default=os.path.join(ROOT, 'dist'))
    ap.add_argument('--shots')
    a = ap.parse_args()
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
    async with async_playwright() as p:
        results = [await study(p, a.dist, 390, 844, a.shots), await study(p, a.dist, 360, 720, a.shots),
                   await play(p, a.dist, 390, 844, a.shots)]
    raise SystemExit(0 if all(results) else 1)


asyncio.run(main())
