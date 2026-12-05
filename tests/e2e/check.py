"""Plays the built site (dist/) in a headless browser, like a player would.

  npm run build && python3 tests/e2e/check.py [--dist DIR] [--shots DIR]

Needs: pip install playwright; playwright install chromium.
Checks on two phone sizes: rounds start and finish without page errors (signs mode, and a regencies
run to GAME OVER), NEXT stays on screen even
when the explanation is long (the card scrolls instead), tapping a region tag outlines it on the map,
the area picker and HOME work, play mode reaches GAME OVER, and a lesson runs from the list to its
result.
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
    await pg.wait_for_selector('#study:not([disabled])')
    return b, pg, errors


async def guess(pg):
    box = await pg.locator('#map').bounding_box()
    await pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5)
    await pg.click('#guess')
    await pg.wait_for_timeout(1400)


async def rounds(p, dist, w, h, shots):
    b, pg, errors = await open_site(p, dist, w, h)
    problems = []
    # the where tag opens the island list: pick Java, then All Indonesia again
    await pg.wait_for_timeout(900)
    await pg.click('#whereTag')
    await pg.wait_for_timeout(400)
    if shots:
        await pg.screenshot(path=f'{shots}/where_menu_{w}x{h}.png')
    await pg.click('.menu [data-island="java"]')
    await pg.wait_for_timeout(800)
    if (await pg.locator('#whereTag').text_content()).strip() != 'Java':
        problems.append('picking Java from the list did not pick it')
    if shots:
        await pg.screenshot(path=f'{shots}/title_java_{w}x{h}.png')
    await pg.click('#whereTag')
    await pg.wait_for_timeout(400)
    await pg.click('.menu [data-island=""]')
    await pg.wait_for_timeout(800)
    if (await pg.locator('#whereTag').text_content()).strip() != 'All Indonesia':
        problems.append('All Indonesia did not go back to all')
    # dragging the map past its edge pulls back
    await pg.mouse.move(w / 2, 200)
    await pg.mouse.down()
    for x in range(int(w / 2), int(w / 2) + 600, 20):
        await pg.mouse.move(x, 200)
    await pg.mouse.up()
    await pg.wait_for_timeout(700)
    vb = await pg.evaluate("()=>document.getElementById('art').getAttribute('viewBox').split(' ').map(Number)")
    if vb[0] < -21:
        problems.append(f'map did not spring back after dragging past the edge ({vb[0]:.0f})')
    await pg.click('#play')
    await pg.wait_for_timeout(600)
    await pg.click('[data-mode="signs"]')
    await pg.wait_for_timeout(600)
    await pg.click('[data-medal="silver"]')
    await pg.wait_for_selector('#guess:not([hidden])')
    # the game scene must actually show: the map's middle is not covered by a dark layer
    await pg.wait_for_timeout(900)
    box = await pg.locator('#map').bounding_box()
    shot = await pg.screenshot(clip={'x': box['x'], 'y': box['y'], 'width': box['width'], 'height': box['height']})
    from PIL import Image
    import io
    px = Image.open(io.BytesIO(shot)).convert('L')
    if sum(px.getdata()) / (px.width * px.height) < 60:
        problems.append('game scene looks blank (map covered)')
    zoomed = stretched = False
    for i in range(40):   # early signs nearly all have a meta; keep going until one has a region tag
        if zoomed and stretched and i >= 8:
            break
        await guess(pg)
        if await pg.locator('#next').text_content() == 'RESULTS':
            break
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
        problems.append('no round with a region tag')
    if await pg.locator('#next').text_content() == 'RESULTS':
        await pg.click('#next')
        await pg.wait_for_timeout(400)
        await pg.click('#overOv #home')
    else:
        await pg.click('#home')
    if not await pg.locator('#title:not([hidden])').count():
        problems.append('HOME did not return to the title')
    await b.close()
    return report(f'rounds {w}x{h}', problems, errors)


async def lessons(p, dist, w, h, shots):
    """LESSONS (#study) opens the lessons: the list, a chapter, a lesson learned and answered all right, its
    pips, then home."""
    b, pg, errors = await open_site(p, dist, w, h)
    problems = []
    L = "document.querySelector('ig-lessons')"
    await pg.click('#study')
    await pg.wait_for_selector('#lessons:not([hidden]) .clist.on')   # after the slabs and the camera's arrival
    await pg.wait_for_timeout(1200)
    if await pg.locator('#lessons .crow').count() != 20:
        problems.append(f"{await pg.locator('#lessons .crow').count()} chapters listed, not 20")
    if not await pg.locator('#lmap .rg.cov').count():
        problems.append('the list map shows no cover')
    if await pg.evaluate("()=>{const s=document.getElementById('lessons');return s.scrollWidth>s.clientWidth}"):
        problems.append('lessons scroll sideways')
    if shots:
        await pg.screenshot(path=f'{shots}/lessons_{w}x{h}.png')
    # a row is chosen with one tap, opened with the second (Javanese Sounds: two lessons)
    ci, n = await pg.evaluate(f"()=>{{const c={L}.data.chapters,i=c.findIndex(x=>x.name==='Javanese Sounds');return [i,c[i].lessons.length]}}")
    row = f'#lessons .crow[data-c="{ci}"]'
    await pg.locator(row).scroll_into_view_if_needed()
    await pg.click(row)
    await pg.wait_for_timeout(800)
    if not await pg.locator(f'{row}.on').count():
        problems.append('tapping a chapter did not choose it')
    await pg.click(row)
    await pg.wait_for_timeout(1200)
    if await pg.locator('#lmap .node').count() != n + 1:
        problems.append(f'the chapter does not show its {n} lessons and the final')
    if shots:
        await pg.screenshot(path=f'{shots}/chapter_{w}x{h}.png')
    sheet = '#lessons .sheet.on'
    await pg.click(f'{sheet} .go button:last-child')   # START
    await pg.wait_for_timeout(1500)
    if not await pg.locator('#lmap .tag').count():
        problems.append('learning shows no names on the map')
    if shots:
        await pg.screenshot(path=f'{shots}/learn_{w}x{h}.png')
    words = await pg.evaluate(f"()=>{L}.run.lesson.words.length")
    for _ in range(words):
        await pg.click(f'{sheet} .go button:last-child')
        await pg.wait_for_timeout(300)
    await pg.wait_for_timeout(900)
    if not await pg.locator('#lmap .rg.ask').count():
        problems.append('the quiz lights no region')
    asks = await pg.evaluate(f"()=>{L}.run.lesson.asks.length")
    for i in range(asks):
        j = await pg.evaluate(f"()=>{{const r={L}.run,a=r.lesson.asks[r.i];return a.options.indexOf(a.answer)}}")
        await pg.locator(f'{sheet} .opt').nth(j).click()
        await pg.wait_for_timeout(250)
        if i == 0:
            if not await pg.locator(f'{sheet} .opt.right').count():
                problems.append('the right answer is not marked')
            if await pg.locator('#lmap .tag').count() != 4:
                problems.append('the four names do not show on the map')
            if shots:
                await pg.screenshot(path=f'{shots}/quiz_{w}x{h}.png')
        if not await pg.evaluate("()=>[...document.querySelectorAll('#lessons .sheet.on .opt')].every(o=>o.scrollWidth<=o.clientWidth+1)"):
            problems.append(f'an option overflows its row in question {i + 1}')
        await pg.click(f'{sheet} .go button')
        await pg.wait_for_timeout(150)
    await pg.wait_for_timeout(900)
    if (await pg.locator(f'{sheet} .hd h2').text_content() or '').split('/')[0].strip() != str(asks):
        problems.append('the result does not count every right answer')
    if shots:
        await pg.screenshot(path=f'{shots}/clear_{w}x{h}.png')
    await pg.click(f'{sheet} .go button:last-child')   # DONE
    await pg.wait_for_timeout(1200)
    if await pg.locator(f'{sheet} .pips i.on').count() != 3:
        problems.append('all right did not give three pips')
    await pg.click(f'{sheet} .out')
    await pg.wait_for_timeout(1000)
    if not await pg.locator(f'{row} .pg i.on').count():
        problems.append('the list does not show the lesson done')
    await pg.click('#lessons .home')
    await pg.wait_for_timeout(500)
    if not await pg.locator('#title:not([hidden])').count():
        problems.append('home did not return to the title')
    await b.close()
    return report(f'lessons {w}x{h}', problems, errors)


async def play(p, dist, w, h, shots):
    b, pg, errors = await open_site(p, dist, w, h)
    problems = []
    if shots:
        await pg.screenshot(path=f'{shots}/title_{w}x{h}.png')
    # PLAY opens the modes in place, pushing LESSONS out; a mode opens the medals; this run is regencies
    await pg.click('#play')
    await pg.wait_for_timeout(600)
    if await pg.evaluate("()=>document.getElementById('study').closest('.fold').getBoundingClientRect().height") > 2:
        problems.append('LESSONS still showing with the modes open')
    if not await pg.locator('[data-mode="regencies"]').is_visible():
        problems.append('modes did not open')
    if shots:
        await pg.screenshot(path=f'{shots}/modes_{w}x{h}.png')
    await pg.click('[data-mode="regencies"]')
    await pg.wait_for_timeout(600)
    if not await pg.locator('[data-medal="platinum"]').is_visible():
        problems.append('medals did not open')
    if 'Regencies' not in (await pg.locator('#play').text_content() or ''):
        problems.append('PLAY does not say which mode')
    if shots:
        await pg.screenshot(path=f'{shots}/medals_{w}x{h}.png')
    await pg.click('[data-medal="platinum"]')
    await pg.wait_for_selector('#guess:not([hidden])')
    shown = await pg.evaluate("()=>{const s=document.querySelector('ig-app').state;return [s.req.mode, s.round && s.round.q ? s.round.q.shown : null]}")
    if shown[0] != 'regencies':
        problems.append('the run is not in regencies mode')
    elif shown[1] and (shown[1]['district'] or shown[1]['village'] or shown[1]['province'] or not shown[1]['regency']):
        problems.append(f'a regencies sign shows more than the regency: {shown[1]}')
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
        await b.close()
        return report(f'play {w}x{h}', problems, errors)
    if 'Platinum' not in (await pg.locator('#overOv .om').text_content() or ''):
        problems.append('GAME OVER does not show the medal')
    # the breakdown: HP per round, the islands, the dictionary
    try:
        await pg.wait_for_selector('#overOv .hpc', timeout=8000)
    except Exception:
        problems.append('the breakdown never came up')
        await b.close()
        return report(f'play {w}x{h}', problems, errors)
    rounds = int(await pg.locator('#overOv .bstats dd').first.text_content())
    if await pg.locator('#overOv .hpc .pt').count() != rounds:
        problems.append('HP chart does not have a point per round')
    if not await pg.locator('#overOv .imap .il:not(.none)').count():
        problems.append('no island is coloured')
    if not await pg.locator('#overOv .dict').count():
        problems.append('no clue dictionary')
    if await pg.evaluate("()=>{const b=document.getElementById('overOv');return b.scrollWidth>b.clientWidth}"):
        problems.append('GAME OVER scrolls sideways')
    if shots:
        await pg.screenshot(path=f'{shots}/over_{w}x{h}.png')
        await pg.screenshot(path=f'{shots}/over_full_{w}x{h}.png', full_page=False)
    # a round opens over the page and Escape closes it
    await pg.locator('#overOv .hpc .pt').first.click()
    await pg.wait_for_timeout(400)
    if not await pg.locator('.bov.on .bsheet').count():
        problems.append('tapping a round did not open it')
    elif shots:
        await pg.screenshot(path=f'{shots}/over_round_{w}x{h}.png')
    await pg.keyboard.press('Escape')
    await pg.wait_for_timeout(300)
    if await pg.locator('.bov.on').count():
        problems.append('Escape did not close the round')
    # mix-ups, then the replay plays and can be paused and jumped
    await pg.click('#overOv .tabs button:nth-child(2)')
    if not await pg.locator('#overOv .mix tbody tr').count():
        problems.append('mix-ups table is empty')
    await pg.click('#overOv .tabs button:nth-child(3)')
    await pg.wait_for_timeout(5200)
    if not (await pg.locator('#overOv .rboard p').text_content() or '').strip():
        problems.append('replay shows no sign')
    if shots:
        await pg.locator('#overOv .rstage').scroll_into_view_if_needed()
        await pg.screenshot(path=f'{shots}/over_replay_{w}x{h}.png')
    await pg.locator('#overOv .tl button').last.click()
    await pg.wait_for_timeout(300)
    if (await pg.locator('#overOv .ctl .play').text_content()).strip() != '▶':
        problems.append('jumping to a round did not pause the replay')
    if not await pg.locator('#overOv .rstage .ans').count():
        problems.append('a jumped-to round does not show its answer')
    # AGAIN starts a new run and the breakdown goes away
    await pg.click('#again')
    await pg.wait_for_selector('#guess:not([hidden])', timeout=8000)
    if await pg.locator('#overOv:not([hidden])').count():
        problems.append('the breakdown stayed after AGAIN')
    await b.close()
    return report(f'play {w}x{h}', problems, errors)


async def fast(p, dist, w, h):
    """Answers and skips the result at once, round after round: nothing from the skipped round
    may linger (answer marks on the map, flying chips), and the HP bar must still show what the
    session holds."""
    b, pg, errors = await open_site(p, dist, w, h)
    problems = []
    await pg.click('#play')
    await pg.wait_for_timeout(600)
    await pg.click('[data-mode="signs"]')
    await pg.wait_for_timeout(600)
    await pg.click('[data-medal="silver"]')
    await pg.wait_for_selector('#guess:not([hidden])')
    for i in range(4):
        await pg.wait_for_selector('#guess:not([hidden]):not([disabled]), #guess:not([hidden])')
        box = await pg.locator('#map').bounding_box()
        await pg.mouse.click(box['x'] + box['width'] * .3, box['y'] + box['height'] * .4)
        await pg.click('#guess')
        await pg.wait_for_selector('#next', state='visible')
        if await pg.locator('#next').text_content() == 'RESULTS':
            break
        await pg.click('#next')
    await pg.wait_for_timeout(2500)
    left = await pg.evaluate("()=>document.querySelectorAll('#map .ans, #map .link, #map .area').length")
    if left:
        problems.append(f'{left} answer marks left on the next round map')
    if await pg.evaluate("()=>document.querySelectorAll('.flying').length"):
        problems.append('a flying chip was left behind')
    shown = await pg.evaluate("""()=>{const s=document.querySelector('ig-app').state.stats;
      return s ? [s.hp, document.getElementById('hpTxt').textContent.replace(/[^0-9]/g,'')] : null}""")
    if shown and shown[1] and str(shown[0]) != shown[1]:
        problems.append(f'HP shows {shown[1]}, the session has {shown[0]}')
    await b.close()
    return report(f'fast skip {w}x{h}', problems, errors)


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
        results = [await rounds(p, a.dist, 390, 844, a.shots), await rounds(p, a.dist, 360, 720, a.shots),
                   await play(p, a.dist, 390, 844, a.shots),
                   await lessons(p, a.dist, 390, 844, a.shots), await lessons(p, a.dist, 360, 720, a.shots),
                   await fast(p, a.dist, 390, 844)]
    raise SystemExit(0 if all(results) else 1)


asyncio.run(main())
