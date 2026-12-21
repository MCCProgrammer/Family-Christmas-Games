import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

test('TV, comando e convidado partilham a sala', async ({ browser, page: tv }, info) => {
  test.setTimeout(60000)
  const errors: string[] = []
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
  const guest = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true })
  for (const p of [tv, phone, guest]) p.on('pageerror', (e) => errors.push(e.message))
  let tokens: { guest: string; control: string } | undefined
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
  await expect(tv.getByText('Começar a jogar')).toBeVisible()
  await shot(tv, 'tv')
  await click(tv, 'Ligar telemóvel')
  await click(tv, 'Comando')
  await expect(tv.locator('dialog svg[role="img"], dialog svg[width="230"]')).toHaveCount(1)
  await shot(tv, 'pair')
  await click(tv, 'Fechar')
  await click(tv, 'Como ligar à TV')
  await expect(tv.getByLabel('Endereço da TV')).toHaveValue(/^http:\/\/localhost:3417\/\?tv=/)
  await expect(tv.getByText('A transmissão começa no menu do Google Chrome.')).toBeVisible()
  await click(tv, 'Fechar')
  await tv.getByTitle('Como transmitir para a TV').click()
  const opened = tv.context().waitForEvent('page')
  await tv.getByText('Abrir ecrã da TV').click()
  const screen = await opened
  await screen.setViewportSize({ width: 1280, height: 720 })
  await expect(screen.getByText('Entra no jogo')).toBeVisible()
  // A new tab opened directly by the host may inherit audio activation.
  if (await screen.locator('.sound-unlock').isVisible()) await screen.getByText('Entra no jogo').click()
  await expect(screen.getByRole('button')).toHaveCount(0)
  await shot(screen, 'cast')
  await click(tv, 'Fechar')
  const url = 'http://127.0.0.1:3417/#entrar='
  await phone.goto(url + tokens!.control)
  await guest.goto(url + tokens!.guest)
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
  await guest.getByText('Apoiar').first().click()
  await expect(tv.getByText('👏 Força, Renas!')).toBeVisible()
  guest.on('dialog', (d) => d.accept())
  await guest.locator('input[accept="image/*"]').first().setInputFiles(info.outputPath('tv.png'))
  await expect(tv.locator('img.badge')).toHaveCount(1)
  await shot(guest, 'guest')
  await click(phone, 'Jogos')
  await phone.getByText('Torre de copos').click()
  await click(phone, 'Um de cada vez')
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
  await phone.getByText('Terminou!').first().click()
  await expect(tv.getByText('Guardar resultados')).toBeDisabled()
  await phone.getByText('Terminou!').last().click()
  await click(phone, 'Guardar resultados')
  await click(phone, 'Atribuir pontos')
  await expect(tv.getByText('3 pts', { exact: true })).toBeVisible()
  await click(phone, 'Pódio final')
  await expect(screen.getByText('2.º lugar')).toBeVisible()
  await expect(screen.getByAltText('Equipa Renas')).toHaveCount(0)
  await shot(screen, 'suspense')
  await expect(screen.getByAltText('Equipa Renas')).toBeVisible({ timeout: 8000 })
  await expect(screen.locator('canvas.fireworks')).toHaveCount(2)
  await screen.waitForTimeout(800)
  await expect(screen.locator('.champion')).toHaveCount(1)
  await shot(screen, 'winner')
  expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  await click(phone, 'Voltar à classificação')
  await click(phone, 'Jogos')
  await phone.getByText('Bolas de neve').click()
  await phone.getByLabel('Contagem 3, 2, 1').click()
  await expect(phone.getByLabel('Contagem 3, 2, 1')).not.toBeChecked()
  await click(phone, 'Marcar pontos')
  await click(phone, 'Mais um para Duendes')
  await expect(tv.getByLabel('Duendes', { exact: true })).toHaveValue('1')
  await click(phone, 'Guardar resultados')
  await click(phone, 'Atribuir pontos')
  await expect(tv.getByText('4 pts', { exact: true })).toHaveCount(2)
  await tv.reload()
  await expect(tv.getByText('4 pts', { exact: true })).toHaveCount(2)
  await shot(tv, 'scores')
  await click(phone, 'Pódio final')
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
  await guest.locator('input[accept="video/*"]').first().setInputFiles(file)
  await expect(guest.getByText('Replay pronto!')).toBeVisible({ timeout: 12000 })
  await click(phone, 'Momentos')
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
  await guest.close()
  await phone.close()
})

test('a webcam continua ligada durante o jogo', async ({ playwright }) => {
  const browser = await playwright.chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  })
  try {
    const tv = await browser.newPage()
    await tv.goto('http://localhost:3417')
    await tv.getByRole('button', { name: 'Momentos', exact: true }).click()
    await tv.getByRole('button', { name: 'Gravar neste dispositivo' }).click()
    const stop = tv.getByRole('button', { name: 'A gravar · Parar e analisar' })
    await expect(stop).toBeVisible()
    await tv.getByRole('button', { name: 'Jogos', exact: true }).click()
    await tv.getByText('Torre de copos', { exact: true }).first().click()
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
  await screen.goto('http://localhost:3417/?tv')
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
  await page.getByRole('button', { name: 'Equipas', exact: true }).click()
  for (const name of ['Renas', 'Duendes', 'Estrelas']) {
    await page.getByLabel('Nome da equipa').fill(name)
    await page.getByText('Criar equipa', { exact: true }).click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Jogos', exact: true }).click()
  await page.getByText('Bolas de neve').click()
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
  await page.getByText('Guardar resultados').click()
  await expect(page.getByText('Equipas por jogar · 1')).toBeVisible()
  await expect(screen.getByText('Estrelas')).toBeVisible()
  await page.getByText('Marcar pontos').click()
  await page.getByLabel('Estrelas', { exact: true }).fill('3')
  await page.getByText('Guardar resultados').click()
  await page.getByText('Atribuir e abrir pódio').click()
  await expect(screen.getByText('Quem venceu?')).toBeVisible()
  await expect.poll(level).toBeGreaterThan(0.003)
  await page.getByText('Revelar próximo').click()
  await expect(screen.getByText('3.º lugar')).toBeVisible()
  await expect(screen.getByText('Renas')).toHaveCount(0)
  await page.getByText('Revelar próximo').click()
  await expect(screen.getByText('2.º lugar')).toBeVisible()
  await expect(screen.getByText('Renas')).toHaveCount(0)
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
