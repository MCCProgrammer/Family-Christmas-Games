import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const port = process.env.PORT || '3417'

async function start(page: Page) {
  page.on('dialog', (d) => d.accept())
  await page.goto('/')
  await page.getByText('Definições', { exact: true }).click()
  await page.getByText('Reiniciar tudo').click()
}
async function add(page: Page, name: string) {
  await page.getByPlaceholder('Nome do jogador').fill(name)
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(page.getByPlaceholder('Nome do jogador')).toHaveValue('')
}

test('TV e comando partilham a sala', async ({ browser, page: tv }, info) => {
  test.setTimeout(60000)
  const errors: string[] = []
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
  for (const p of [tv, phone]) p.on('pageerror', (e) => errors.push(e.message))
  let tokens: { control: string } | undefined
  tv.on('websocket', (ws) =>
    ws.on('framereceived', (frame) => {
      const packet = JSON.parse(String(frame.payload))
      if (packet.tokens) tokens = packet.tokens
    }),
  )
  const click = (p: Page, name: string) =>
    p.getByRole('button', { name, exact: true }).click({ timeout: 3500 })
  const shot = async (p: Page, name: string) => {
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({ path: info.outputPath(name + '.png'), fullPage: true })
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await tv.goto('/')
  tv.once('dialog', (d) => d.accept())
  await click(tv, 'Definições')
  await click(tv, 'Reiniciar tudo')
  await expect(tv.getByText('Jogos da noite')).toBeVisible()
  await shot(tv, 'tv')
  await click(tv, 'Ligar comando')
  await expect(tv.locator('dialog').getByText(/Dashcam|Convidado/)).toHaveCount(0)
  await expect(tv.locator('dialog svg[role="img"], dialog svg[width="230"]')).toHaveCount(1)
  await shot(tv, 'pair')
  await click(tv, 'Fechar')
  await click(tv, 'Como ligar à TV')
  await expect(tv.getByLabel('Endereço da TV')).toHaveValue(
    new RegExp('^http://localhost:' + port + '/\\?tv='),
  )
  await expect(tv.getByText('A transmissão começa no menu do Google Chrome.')).toBeVisible()
  await click(tv, 'Fechar')
  await tv.getByTitle('Como transmitir para a TV').click()
  const opened = tv.context().waitForEvent('page')
  await tv.getByText('Abrir ecrã da TV').click()
  const screen = await opened
  await screen.setViewportSize({ width: 1280, height: 720 })
  await expect(screen.getByRole('heading', { name: 'Jogos de Natal' })).toBeVisible()
  // Only the remote has a code, and it never shows on the TV.
  await expect(screen.locator('aside')).toHaveCount(0)
  // A new tab opened directly by the host may inherit audio activation.
  if (await screen.locator('.sound-unlock').isVisible()) await screen.locator('.sound-unlock').click()
  await expect(screen.getByRole('button')).toHaveCount(0)
  await shot(screen, 'cast')
  await click(tv, 'Fechar')
  const url = 'http://127.0.0.1:' + port + '/#entrar='
  await phone.goto(url + tokens!.control)
  await expect(phone.getByText('Comando', { exact: true })).toBeVisible()
  await shot(phone, 'phone')
  await click(phone, 'Família')
  for (const name of ['Ana', 'Zé']) {
    await phone.getByPlaceholder('Nome do jogador').fill(name)
    if (name === 'Ana') {
      await phone.getByLabel('Foto do jogador').setInputFiles(info.outputPath('tv.png'))
      await expect(phone.getByAltText('Pré-visualização')).toBeVisible()
    }
    await click(phone, 'Adicionar')
  }
  await expect(screen.locator('img.portrait')).toHaveCount(1)
  await expect(phone.getByText('Jogadores · 2')).toBeVisible()
  await shot(phone, 'family')
  await click(phone, 'Usar ícone')
  await expect(screen.locator('img.portrait')).toHaveCount(0)
  phone.once('dialog', (d) => d.accept())
  await phone.getByLabel('Foto de Ana').setInputFiles(info.outputPath('tv.png'))
  await expect(screen.locator('img.portrait')).toHaveCount(1)
  await click(phone, 'Início')
  await click(phone, 'Sortear equipas')
  await expect(tv.getByRole('heading', { name: 'Renas' })).toBeVisible()
  await shot(phone, 'teams')
  phone.once('dialog', (d) => d.accept())
  await phone
    .locator('article', { hasText: 'Renas' })
    .locator('input[type="file"]')
    .setInputFiles(info.outputPath('tv.png'))
  await expect(tv.locator('img.badge')).toHaveCount(1)
  await click(phone, 'Jogos')
  await shot(phone, 'games')
  await click(phone, 'Sortear e começar')
  await click(phone, 'Jogos')
  await phone.getByRole('button', { name: /^Soprar os laços/ }).click()
  await expect(screen.locator('.contender')).toHaveCount(2)
  await shot(phone, 'match')
  await click(phone, 'Iniciar cronómetro')
  await expect(screen.locator('.countdown')).toHaveText('3')
  await expect(phone.getByText('Terminou!').first()).toBeDisabled()
  await expect(screen.locator('.countdown')).toHaveText('Já!')
  await shot(screen, 'go')
  await click(phone, 'Pausa')
  await expect(tv.getByText('Retomar')).toBeVisible()
  await click(phone, 'Retomar')
  await expect(screen.locator('.countdown')).toHaveCount(0)
  await shot(phone, 'timer')
  await shot(screen, 'duel')
  await phone.locator('.duel .panel', { hasText: 'Renas' }).getByText('Terminou!').click()
  await expect(tv.getByText('Guardar resultados')).toBeDisabled()
  await phone.getByText('Terminou!').last().click()
  await click(phone, 'Guardar resultados')
  await click(phone, 'Classificação')
  await expect(tv.getByText('3 pts', { exact: true })).toBeVisible()
  await click(phone, 'Pódio final')
  await expect(screen.getByText('Quem venceu?')).toBeVisible()
  await expect(screen.locator('.showdown article')).toHaveCount(2)
  await expect(screen.getByAltText('Equipa Renas')).toHaveCount(0)
  await shot(screen, 'suspense')
  await expect(screen.getByText('E quem vence é…')).toBeVisible({ timeout: 16000 })
  await expect(screen.getByAltText('Equipa Renas')).toBeVisible({ timeout: 8000 })
  await expect(screen.locator('canvas.fireworks')).toHaveCount(2)
  await screen.waitForTimeout(800)
  await expect(screen.locator('.champion')).toHaveCount(1)
  await shot(screen, 'winner')
  expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  await click(phone, 'Voltar à classificação')
  await click(phone, 'Jogos')
  await phone.getByRole('button', { name: /^Apanhar as bolinhas de neve/ }).click()
  await phone.getByLabel('Contagem 3, 2, 1').click()
  await expect(phone.getByLabel('Contagem 3, 2, 1')).not.toBeChecked()
  await click(phone, 'Marcar pontos')
  await click(phone, 'Mais um para Duendes')
  await expect(tv.getByLabel('Duendes', { exact: true })).toHaveValue('1')
  await click(phone, 'Guardar resultados')
  await click(phone, 'Classificação')
  await expect(tv.getByText('4 pts', { exact: true })).toHaveCount(2)
  await tv.reload()
  await expect(tv.getByText('4 pts', { exact: true })).toHaveCount(2)
  await shot(tv, 'scores')
  await click(phone, 'Pódio final')
  await click(phone, 'Revelar próximo')
  await expect(tv.getByText('Parabéns!')).toBeVisible()
  await expect(screen.locator('.champion')).toHaveCount(2)
  await expect(screen.locator('.champion img.portrait')).toHaveCount(1)
  await expect(screen.getByAltText('Equipa Renas')).toBeVisible()
  await shot(screen, 'tie')
  expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  await shot(phone, 'podium')
  await click(phone, 'Voltar à classificação')
  const file = info.outputPath('sample.mp4')
  mkdirSync(info.outputDir, { recursive: true })
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=480x270:rate=15:duration=12',
    '-f',
    'lavfi',
    '-i',
    'aevalsrc=sin(440*2*PI*t)*if(between(t\\,8\\,8.5)\\,0.9\\,0.02):d=12',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    '-y',
    file,
  ])
  await click(phone, 'Momentos')
  await phone.locator('input[accept="video/*"]').first().setInputFiles(file)
  await expect(phone.getByText('Replay pronto!')).toBeVisible({ timeout: 12000 })
  await expect(phone.getByText(/Maior pico .*00:08/)).toBeVisible()
  await click(phone, 'Replay na TV')
  await expect(screen.locator('.overlay video')).toBeVisible()
  await expect
    .poll(() => screen.locator('.overlay video').evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0)
  await click(phone, 'Fechar replay')
  await expect(screen.locator('.overlay video')).toHaveCount(0)
  await phone.locator('.clips').getByText('Câmara lenta · 0,5×').click()
  await expect
    .poll(() => screen.locator('.overlay video').evaluate((v: HTMLVideoElement) => v.playbackRate))
    .toBe(0.5)
  await click(phone, 'Fechar replay')
  expect(errors).toEqual([])
  await screen.close()
  await phone.close()
})

test('a webcam continua ligada durante o jogo', async ({ playwright }) => {
  const browser = await playwright.chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  })
  try {
    const tv = await browser.newPage()
    await tv.goto('http://localhost:' + port)
    await tv.getByRole('button', { name: 'Momentos', exact: true }).click()
    await tv.getByRole('button', { name: 'Gravar neste dispositivo' }).click()
    const stop = tv.getByRole('button', { name: 'A gravar · Parar e analisar' })
    await expect(stop).toBeVisible()
    await tv.getByRole('button', { name: 'Jogos', exact: true }).click()
    await tv.getByRole('button', { name: 'Classificação', exact: true }).click()
    await expect(stop).toBeVisible()
    await tv.waitForTimeout(1700)
    await stop.click()
    await tv.getByRole('button', { name: 'Momentos', exact: true }).click()
    await expect(tv.getByText('Replay pronto!')).toBeVisible({ timeout: 10000 })
  } finally {
    await browser.close()
  }
})

test('três equipas, música no ecrã, rotação e final surpresa', async ({ browser, page }, info) => {
  test.setTimeout(45000)
  await page.goto('/')
  page.once('dialog', (d) => d.accept())
  await page.getByText('Definições', { exact: true }).click()
  await page.getByText('Reiniciar tudo').click()
  const screen = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await screen.addInitScript(() => {
    // Tap the final mix at the TV's audio destination. Oscillators alone can be silent.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (this.context instanceof AudioContext && args[0] === this.context.destination) {
        const analyser = this.context.createAnalyser()
        Reflect.apply(connect, this, [analyser])
        Reflect.apply(connect, analyser, args)
        const samples = new Float32Array(analyser.fftSize)
        setInterval(() => {
          analyser.getFloatTimeDomainData(samples)
          const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)
          document.documentElement.dataset.level = String(rms)
        }, 25)
        return args[0]
      }
      return Reflect.apply(connect, this, args)
    } as typeof connect
  })
  const errors: string[] = []
  screen.on('pageerror', (err) => errors.push(err.message))
  await screen.goto('http://localhost:' + port + '/?tv')
  await expect(page.locator('.sound-warning')).toBeVisible()
  await screen.getByText('Ativar som').click()
  const level = () => screen.evaluate(() => Number(document.documentElement.dataset.level || 0))
  const quiet = 0.0001
  await expect.poll(level).toBeGreaterThan(0.01)
  await expect(page.locator('.sound-warning')).toHaveCount(0)
  await page.locator('.sound-options summary').click()
  await screen.waitForTimeout(4750)
  await expect.poll(level).toBeLessThan(quiet)
  await page.getByText('Testar som na TV').click()
  await expect.poll(level).toBeGreaterThan(0.01)
  await page.locator('.sound-options summary').click()
  await page.getByRole('button', { name: 'Família', exact: true }).click()
  for (const name of ['Ana', 'Zé', 'Rita']) await add(page, name)
  await page.locator('nav').getByText('Equipas').click()
  for (const name of ['Renas', 'Duendes', 'Estrelas']) {
    await page.getByLabel('Nome da equipa').fill(name)
    await page.getByText('Criar equipa', { exact: true }).click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
  }
  for (const [i, name] of ['Ana', 'Zé', 'Rita'].entries())
    await page.locator('article').nth(i).getByRole('button', { name }).click()
  await page.getByRole('button', { name: 'Jogos', exact: true }).click()
  for (const name of ['Soprar os laços', 'Flip tac toe', 'Bola de Natal', 'Espátulas', 'Embrulho'])
    await page.locator('.game', { hasText: name }).click()
  await expect(page.getByText('3 pessoas · 1 partida')).toBeVisible()
  await page.getByText('Sortear e começar').click()
  await page.getByLabel('Contagem 3, 2, 1').click()
  await expect(page.getByLabel('Contagem 3, 2, 1')).not.toBeChecked()
  await page.locator('.sound-options summary').click()
  await page.getByText('Corrida', { exact: true }).click()
  await page.getByText('Marcar pontos').click()
  await expect.poll(level).toBeGreaterThan(0.01)
  await page.getByText('Sem música').click()
  await expect(page.getByText('Sem música')).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(300)
  await expect.poll(level).toBeLessThan(quiet)
  await page.waitForTimeout(500)
  expect(await level()).toBeLessThan(quiet)
  await page.getByText('Natal', { exact: true }).click()
  await expect.poll(level).toBeGreaterThan(0.01)
  await page.getByLabel('Renas', { exact: true }).fill('8')
  await page.getByLabel('Duendes', { exact: true }).fill('5')
  await page.getByLabel('Estrelas', { exact: true }).fill('3')
  await page.getByText('Guardar resultados').click()
  await expect(page.getByText('Programa completo!')).toBeVisible()
  await page.getByText('Abrir pódio final').click()
  await expect(screen.getByText('Quem venceu?')).toBeVisible()
  await expect.poll(level).toBeGreaterThan(0.003)
  await page.getByText('Revelar próximo').click()
  await expect(screen.getByText('3.º lugar')).toBeVisible()
  await expect(screen.getByText('Renas')).toHaveCount(0)
  await expect(screen.getByText('Duendes')).toHaveCount(0)
  await page.getByText('Revelar próximo').click()
  await expect(screen.locator('.place-1.revealed')).toContainText('Renas')
  await screen.waitForTimeout(950)
  await screen.screenshot({ path: info.outputPath('stairs.png') })
  await expect(screen.locator('.champion')).toContainText('Renas')
  await screen.waitForTimeout(3800)
  await expect(screen.locator('.revealed')).toHaveCount(3)
  expect(errors).toEqual([])
  await expect.poll(level).toBeGreaterThan(0.01)
  await page.getByText('Repetir pódio').click()
  await expect(screen.locator('.revealed')).toHaveCount(0)
  await page.getByText('Voltar à classificação').click()
  await expect.poll(level).toBeLessThan(quiet)
  await screen.close()
})

test('equipas: o programa roda os jogos e o embrulho junta pares mistos', async ({
  browser,
  page,
}, info) => {
  await start(page)
  await page.getByRole('button', { name: 'Família', exact: true }).click()
  for (const name of ['Ana', 'Zé', 'Rita', 'Rui', 'Eva', 'Gil']) await add(page, name)
  await page.getByRole('button', { name: 'Início', exact: true }).click()
  await page.getByRole('button', { name: 'Sortear equipas' }).click()
  await page.getByRole('button', { name: 'Preparar jogos' }).click()
  await expect(page.locator('.game[aria-pressed="true"]')).toHaveCount(6)
  await expect(page.getByText('6 pessoas · 16 partidas')).toBeVisible()
  await expect(page.getByText('Cada pessoa joga 6 vezes.')).toBeVisible()
  await page.screenshot({ path: info.outputPath('games.png'), fullPage: true })
  const screen = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await screen.goto('http://localhost:' + port + '/?tv')
  await page.getByText('Sortear e começar').click()
  await expect(page.getByText('Partida 1 de 16')).toBeVisible()
  await expect(screen.locator('.screen .contender')).toHaveCount(2)
  await screen.waitForTimeout(1200)
  await screen.screenshot({ path: info.outputPath('next-tv.png') })
  await page.screenshot({ path: info.outputPath('next.png'), fullPage: true })
  const title = await page.locator('.heading h2').first().innerText()
  await page.getByText('Deixar para depois').click()
  await expect(page.locator('.heading h2').first()).not.toHaveText(title)
  await page.getByRole('button', { name: 'Jogos', exact: true }).click()
  await expect(page.locator('.program li')).toHaveCount(16)
  const names = await page.locator('.program li b').allInnerTexts()
  // Only the postponed match, now last, may follow one of the same game.
  expect(names.slice(0, -1).filter((n, i) => n === names[i - 1])).toEqual([])
  await page.screenshot({ path: info.outputPath('program.png'), fullPage: true })
  await screen.screenshot({ path: info.outputPath('program-tv.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('program-phone.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: /^Embrulho a dois/ }).first().click()
  await page.screenshot({ path: info.outputPath('gift-phone.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByLabel('Contagem 3, 2, 1').click()
  await page.getByText('Iniciar cronómetro').click()
  await expect(screen.locator('.screen .live-pair > div')).toHaveCount(2)
  await screen.screenshot({ path: info.outputPath('gift-tv.png') })
  await page.screenshot({ path: info.outputPath('gift.png') })
  for (let i = 0; i < 2; i++) await page.getByText('Terminou!').first().click()
  await page.getByText('Guardar resultados').click()
  // Two mixed pairs give 3 and 1 points to both teams.
  await page.getByRole('button', { name: 'Classificação', exact: true }).click()
  await expect(page.locator('.position b')).toHaveText(['4 pts', '4 pts'])
  await page.screenshot({ path: info.outputPath('scores.png'), fullPage: true })
  await page.getByRole('button', { name: 'Início', exact: true }).click()
  await page.getByRole('button', { name: 'Continuar a jogar' }).click()
  await page.getByText('Anular', { exact: true }).click()
  await expect(page.getByText('Partida 1 de 16')).toBeVisible()
  await expect(page.locator('.heading h2').first()).toHaveText('Embrulho a dois')
  await screen.close()
})

test('só com pessoas, joga o programa todo e chega à final surpresa', async ({
  browser,
  page,
}, info) => {
  test.setTimeout(90000)
  const errors: string[] = []
  await start(page)
  const screen = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  for (const p of [page, screen]) p.on('pageerror', (e) => errors.push(e.message))
  await screen.goto('http://localhost:' + port + '/?tv')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Família').click()
  const order = ['Ana', 'Zé', 'Rita', 'Rui', 'Eva', 'Gilberto']
  for (const name of [...order.slice(0, 5), 'Gil']) await add(page, name)
  // Leaving with Escape keeps the name. Enter saves it everywhere.
  await button('Editar nome de Gil').click()
  await page.getByLabel('Novo nome de Gil').fill('Errado')
  await page.keyboard.press('Escape')
  await button('Editar nome de Gil').click()
  await page.getByLabel('Novo nome de Gil').fill('Gilberto')
  await page.keyboard.press('Enter')
  await expect(button('Editar nome de Gilberto')).toBeVisible()
  await expect(screen.getByText('Gilberto')).toBeVisible()
  await button('Preparar jogos').click()
  await button('Sortear e começar').click()
  await page.getByLabel('Contagem 3, 2, 1').click()
  for (let i = 1; i <= 16; i++) {
    await expect(page.getByText(`Partida ${i} de 16`)).toBeVisible()
    if (i > 1) {
      await expect(screen.locator('.last-result')).toBeVisible()
      expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
        true,
      )
    }
    if (i === 2) await screen.screenshot({ path: info.outputPath('after-tv.png') })
    await page.locator('.next').click()
    const panels = page.locator('.duel .panel')
    await expect(panels.first()).toBeVisible()
    const timed = await page.locator('.duel .clock').count()
    const names = await panels.locator('h2').allInnerTexts()
    // The earliest in the list always wins.
    const strength = (name: string) => Math.min(...name.split(' e ').map((n) => order.indexOf(n)))
    const ranked = names
      .map((name, k) => ({ name, k }))
      .sort((a, b) => strength(a.name) - strength(b.name))
    if (timed)
      for (const { k } of ranked) {
        await panels.nth(k).getByText('Terminou!').click()
        await expect(panels.nth(k).locator('.result')).toBeVisible()
      }
    else await page.getByLabel(ranked[0].name, { exact: true }).fill('5')
    if (i === 3) await screen.screenshot({ path: info.outputPath('match-tv.png') })
    await button('Guardar resultados').click()
  }
  await expect(page.getByText('Programa completo!')).toBeVisible()
  await screen.waitForTimeout(300)
  await screen.screenshot({ path: info.outputPath('complete-tv.png') })
  await page.screenshot({ path: info.outputPath('complete.png') })
  await button('Classificação').click()
  await expect(page.locator('.position')).toHaveCount(6)
  const rows = await page.locator('.position').allInnerTexts()
  const board = rows.map((row) => ({
    name: order.find((name) => row.includes(name))!,
    points: Number(row.match(/(\d+) pts/)![1]),
  }))
  const placed = (from: number, to: number) =>
    board
      .filter((x) => {
        const place = board.findIndex((y) => y.points === x.points) + 1
        return place >= from && place <= to
      })
      .map((x) => x.name)
  await button('Pódio final').click()
  const shot = (name: string) => screen.screenshot({ path: info.outputPath(name + '.png') })
  await expect(screen.getByText('Quem venceu?')).toBeVisible()
  await expect(screen.getByText('A grande final')).toBeVisible({ timeout: 25000 })
  // The finalists appear in the usual order, so the winner is not given away.
  await expect(screen.locator('.showdown h2')).toHaveText(
    order.filter((name) => placed(1, 2).includes(name)),
  )
  await shot('final')
  await expect(screen.getByText('E quem vence é…')).toBeVisible({ timeout: 16000 })
  await expect(screen.locator('.close-up')).toHaveCount(1, { timeout: 5000 })
  await expect(screen.locator('.close-up')).toHaveCount(0, { timeout: 9000 })
  await expect(screen.locator('.champion')).toHaveCount(placed(1, 1).length)
  await expect(screen.locator('.champion').first()).toContainText(placed(1, 1)[0])
  await shot('podium')
  expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  expect(errors).toEqual([])
  await screen.close()
})
