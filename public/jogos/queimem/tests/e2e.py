# Teste de ponta a ponta (Playwright + Chrome): python3 tests/e2e.py [url]
import sys, random
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'file://' + __import__('os').path.abspath('index.html') + '?nointro'
def play(pg, role):
    for _ in range(120):
        if pg.query_selector('.verdict') or pg.query_selector('[data-a=again]'): return True
        if role == 'priest':
            if pg.query_selector('[data-a=ask]'): pg.click('[data-a=ask] >> nth=%d' % random.randrange(8))
            elif pg.query_selector('[data-a=end]'):
                cards = pg.query_selector_all('.card:not(.burned)')
                if random.random() < .6 and cards:
                    random.choice(cards).click()
                    if pg.query_selector('[data-a=burn1]'): pg.click('[data-a=burn1]'); pg.click('[data-a=burn]')
                else: pg.click('[data-a=end]')
            elif pg.query_selector('[data-a=cont]'): pg.click('[data-a=cont]')
        else:
            if pg.query_selector('[data-a=cont]'): pg.click('[data-a=cont]')
            else: pg.query_selector_all('.card.legal')[0].click(); pg.click('[data-a=place]')
    return False
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    errs = []; res = []
    for vp in [(1366, 768), (390, 844)]:
        pg = b.new_page(viewport={'width': vp[0], 'height': vp[1]})
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and errs.append(m.text))
        for visual in ['enhanced', 'original']:
            for role in ['priest', 'witch']:
                pg.goto(URL); pg.evaluate("localStorage.clear()")
                pg.reload()
                if visual == 'original': pg.click('[data-a=modal][data-v=settings]'); pg.click('[data-k=visual][data-v=original]'); pg.click('[data-a=closemodal]')
                pg.click(f'[data-a=role][data-v={role}]'); pg.check('[data-a=hintsbox]'); pg.click('[data-a=start]')
                pg.wait_for_selector('.card')
                tag = f'{vp[0]}_{visual}_{role}'
                for _ in range(3):
                    if role == 'priest' and pg.query_selector('[data-a=ask]'): pg.click('[data-a=ask] >> nth=6')
                    elif role == 'witch':
                        if pg.query_selector('[data-a=cont]'): pg.click('[data-a=cont]')
                        if pg.query_selector('.card.legal'): pg.query_selector_all('.card.legal')[0].click(); pg.click('[data-a=place]')
                pg.wait_for_timeout(900); pg.screenshot(path=f'/tmp/shot_{tag}.png')
                ok = play(pg, role); pg.wait_for_timeout(1400)
                if vp[0] == 1366 and visual == 'enhanced': pg.screenshot(path=f'/tmp/end_{role}.png')
                res.append((tag, ok))
        pg.close()
    # encaixe do tabuleiro, fogueira visível e zoom em vários tamanhos
    for vp in [(1470, 1045), (1366, 768), (1024, 600), (390, 844)]:
        pg = b.new_page(viewport={'width': vp[0], 'height': vp[1]}); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.click('[data-a=start]'); pg.click('[data-a=ask] >> nth=7'); pg.wait_for_selector('[data-a=ask]')
        def fits(tag):
            pg.wait_for_timeout(1100)
            r = pg.evaluate('''() => { const h=document.querySelector('#hud').getBoundingClientRect(), t=document.querySelector('#tray').getBoundingClientRect();
              const cs=[...document.querySelectorAll('.card')].map(c=>c.getBoundingClientRect());
              return {hudTop:h.top, ok: cs.every(c=>c.top>=h.bottom-1 && c.bottom<=t.top+1 && c.left>=0 && c.right<=innerWidth), tray:t.bottom<=innerHeight+1}; }''')
            res.append((f'layout_{vp[0]}x{vp[1]}_{tag}', r['ok'] and r['tray'] and r['hudTop'] >= 0))
        fits('pergunta'); pg.wait_for_timeout(1100); pg.click('[data-a=ask] >> nth=0'); fits('fogueira')
        res.append((f'botao_queimar_visivel_{vp[0]}', pg.query_selector('.btn.fire') is not None))
        pg.click('.card >> nth=0'); res.append((f'queimar_habilitado_{vp[0]}', pg.query_selector('[data-a=burn1]') is not None))
        pg.click('[data-a=zin]'); pg.click('[data-a=zin]'); z2 = 'scale(1.5)' in pg.get_attribute('#board', 'style')
        pg.click('[data-a=zout]'); pg.click('[data-a=zout]'); pg.click('[data-a=zout]'); z3 = 'scale(0.75)' in pg.get_attribute('#board', 'style') or 'scale(0.6' in pg.get_attribute('#board', 'style')
        pg.click('[data-a=zin]'); pg.click('[data-a=zfit]'); z4 = 'scale(1)' in pg.get_attribute('#board', 'style'); fits('apos_zoom')
        res.append((f'zoom_in_out_fit_{vp[0]}', z2 and z3 and z4))
        if vp[0] == 1470: pg.screenshot(path='/tmp/fix_1470.png')
        if vp[0] == 390: pg.screenshot(path='/tmp/fix_390.png')
        pg.close()
    # trilhas em arquivo e verso da carta
    pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.click('[data-a=role][data-v=priest]'); pg.wait_for_timeout(2500); s0 = pg.evaluate("Sound.state()")
    res.append(('musica_menu_toca', s0['cur'] == 'menu' and s0['t'] > 0.5 and not s0['paused'] and not s0['bad'])); res.append(('musica_menu_volume', s0['vol'] > 0.1))
    pg.click('[data-a=start]'); seen = False
    for _ in range(14):
        pg.wait_for_timeout(250)
        if pg.query_selector('.flyback'): seen = True; break
    res.append(('verso_voa_ao_baixar_lacaio', seen)); pg.wait_for_timeout(3500)
    s1 = pg.evaluate("Sound.state()"); res.append(('musica_jogo_toca', s1['cur'] == 'game' and s1['t'] > 0.5 and not s1['paused']))
    res.append(('verso_no_hud', pg.query_selector('.hud-s .tok.back img') is not None))
    pg.click('[data-a=mute]'); pg.wait_for_timeout(300); res.append(('mute_silencia_trilha', pg.evaluate("Sound.state().vol") < 0.01))
    pg.click('[data-a=mute]'); pg.wait_for_timeout(2200); res.append(('desmute_volta', pg.evaluate("Sound.state().vol") > 0.1))
    pg.click('[data-a=menu]'); pg.wait_for_timeout(500); res.append(('volta_menu_trilha_menu', pg.evaluate("Sound.state().cur") == 'menu')); pg.close()
    # introdução animada
    BASE = URL.replace('?nointro', '')
    pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload()
    res.append(('intro_aparece_primeira_vez', pg.query_selector('#intro .igate') is not None))
    pg.click('[data-i=go]'); pg.wait_for_timeout(1500); res.append(('intro_slide1', 'noite' in pg.inner_text('#intro').lower()))
    pg.keyboard.press('Space'); pg.keyboard.press('Space'); pg.wait_for_timeout(3200); pg.screenshot(path='/tmp/intro_fear.png')
    pg.keyboard.press('Space'); pg.keyboard.press('Space'); pg.wait_for_timeout(2500); pg.screenshot(path='/tmp/intro_priest.png')
    pg.keyboard.press('Space'); pg.keyboard.press('Space'); pg.wait_for_timeout(3500); pg.screenshot(path='/tmp/intro_title.png')
    res.append(('intro_final_tem_botao', pg.query_selector('[data-i=end]') is not None)); pg.click('[data-i=end]'); pg.wait_for_timeout(700)
    res.append(('intro_fecha_e_menu', pg.query_selector('#intro') is None and pg.query_selector('[data-a=start]') is not None))
    pg.reload(); res.append(('intro_nao_repete', pg.query_selector('#intro') is None))
    pg.click('[data-a=intro]'); res.append(('intro_revisitavel', pg.query_selector('#intro') is not None)); pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    res.append(('intro_esc_fecha', pg.query_selector('#intro') is None)); pg.close()
    # tutorial interativo + 'O que sei até agora' + grito
    pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.click('[data-a=tutorial]'); pg.wait_for_selector('.coach')
    def hl(): return pg.evaluate("document.querySelectorAll('.tut-hl').length")
    for _ in range(3): pg.click('[data-a=tutnext]'); pg.wait_for_timeout(100)      # passos 1-3
    res.append(('tut_destaque_pergunta', hl() >= 1))
    pg.click('[data-v=irmao][data-a=ask]'); res.append(('tut_bloqueia_pergunta_errada', pg.query_selector('.card') is not None and 'Turno 1' in pg.inner_text('.tray-in')))
    pg.click('[data-v=homem][data-a=ask]'); pg.click('[data-a=tutnext]'); pg.click('[data-a=tutnext]')
    pg.click('[data-v=irmao][data-a=ask]'); pg.click('[data-a=tutnext]')
    pg.click('[data-a=modal][data-v=know]'); pg.wait_for_selector('.ksec')
    know = pg.inner_text('.modal'); res.append(('know_tem_pistas_e_candidatos', 'Pistas' in know and 'Alex' in know and '100%' in know))
    pg.click('[data-a=tutnext]'); pg.wait_for_timeout(1200)
    pg.click('.card[data-c="1"]'); pg.click('[data-a=burn1]'); pg.click('[data-a=burn]'); pg.wait_for_timeout(2400)
    res.append(('tut_final_apos_queimar', 'Era lacaio' in pg.inner_text('.coach') and pg.query_selector('[data-a=tutdone]') is not None))
    pg.click('[data-a=tutdone]'); res.append(('tut_nao_cria_save', pg.query_selector('[data-a=continue]') is None))
    pg.screenshot(path='/tmp/tut_menu.png'); pg.close()
    # 'O que sei' em jogo normal (Padre e Bruxa)
    for role in ['priest', 'witch']:
        pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.click(f'[data-a=role][data-v={role}]'); pg.click('[data-a=start]'); pg.wait_for_timeout(1000)
        if role == 'priest': pg.click('[data-a=ask] >> nth=6')
        else:
            pg.query_selector_all('.card.legal')[0].click(); pg.click('[data-a=place]')
        pg.click('[data-a=modal][data-v=know]'); pg.wait_for_selector('.ksec'); res.append((f'know_{role}', 'Pistas' in pg.inner_text('.modal')))
        pg.close()
    # grito: queimar alguém dispara o som sem erro
    pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.click('[data-a=start]'); pg.click('[data-a=ask] >> nth=0'); pg.wait_for_timeout(1100); pg.click('[data-a=ask] >> nth=1'); pg.click('.card >> nth=0'); pg.click('[data-a=burn1]'); pg.click('[data-a=burn]')
    pg.screenshot(path='/tmp/scream_burn.png'); pg.wait_for_timeout(2500)
    res.append(('queimar_com_grito_sem_erro', True)); pg.close()
    # salvar/continuar
    pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.click('[data-a=start]'); pg.click('[data-a=ask] >> nth=0'); pg.reload(); cont = pg.query_selector('[data-a=continue]') is not None
    if cont: pg.click('[data-a=continue]')
    res.append(('continuar_apos_reload', cont and pg.query_selector('.card') is not None))
    # zoom
    pg.click('[data-a=zin]'); res.append(('zoom', 'scale(1.25)' in pg.get_attribute('#board', 'style')))
    print(res); print('erros:', errs); b.close()
    sys.exit(0 if all(r[1] for r in res) and not errs else 1)
