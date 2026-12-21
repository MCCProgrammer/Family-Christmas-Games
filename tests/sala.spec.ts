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
  expect(await screen.getByRole('button').count()).toBe(0)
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
  await click(phone, 'Iniciar cronómetro')
  await click(phone, 'Pausa')
  await expect(tv.getByText('Retomar')).toBeVisible()
  await click(phone, 'Retomar')
  await shot(phone, 'timer')
  await shot(screen, 'duel')
  await phone.getByText('Terminou!').first().click()
  await expect(tv.getByText('Guardar resultados')).toBeDisabled()
  await phone.getByText('Terminou!').last().click()
  await click(phone, 'Guardar resultados')
  await click(phone, 'Atribuir pontos')
  await expect(tv.getByText('3 pts', { exact: true })).toBeVisible()
  await click(phone, 'Pódio final')
  await expect(screen.getByAltText('Equipa Renas')).toBeVisible()
  await expect(screen.locator('.champion')).toHaveCount(1)
  await shot(screen, 'winner')
  expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  await click(phone, 'Voltar à classificação')
  await click(phone, 'Jogos')
  await phone.getByText('Bolas de neve').click()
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
