import { X509Certificate } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { request } from 'node:https'
import { readFileSync } from 'node:fs'

test('quatro dashcams, direto, fotos e replays', async ({ playwright }, info) => {
  test.setTimeout(145000)
  const browser = await playwright.chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  })
  const errors: string[] = []
  try {
    const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const url = 'http://localhost:' + (process.env.PORT || 3417) + '/'
    let creds: { tokens: Record<string, string>; cameraPort: number }
    tv.on('websocket', (ws) =>
      ws.on('framereceived', (frame) => {
        const packet = JSON.parse(String(frame.payload))
        if (packet.tokens) creds = packet
      }),
    )
    tv.on('pageerror', (e) => errors.push(String(e)))
    await tv.goto(url + '?tv')
    await expect(tv.locator('.screen')).toBeVisible()
    expect(creds!.cameraPort).toBe(Number(process.env.PORT || 3417) + 443)
    const secure = 'https://127.0.0.1:' + creds!.cameraPort + '/'
    await new Promise<void>((resolve, reject) => {
      const req = request(
        secure,
        { ca: new X509Certificate(readFileSync('certs-local/Natal.cer')).toString() },
        (res) => {
          res.resume()
          resolve()
        },
      )
      req.on('error', reject)
      req.end()
    })
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
    await phone.goto(url + '#entrar=' + creds!.tokens.control)
    await phone.getByRole('button', { name: 'Equipas', exact: true }).click()
    if (!(await phone.getByRole('heading', { name: 'Renas' }).count())) {
      for (const team of ['Renas', 'Duendes']) {
        await phone.getByLabel('Nome da equipa').fill(team)
        await phone.getByText('Criar equipa', { exact: true }).click()
        await expect(phone.getByRole('heading', { name: team })).toBeVisible()
      }
    }
    await phone.getByRole('button', { name: 'Próximo jogo' }).click()
    await expect(phone.getByText('Quem joga agora?')).toBeVisible()
    await phone.getByText('Iniciar cronómetro').click()
    await phone.getByRole('button', { name: 'Câmaras' }).click()
    await phone.getByText('Mostrar QR das câmaras na TV').click()
    await expect(tv.locator('.invite svg')).toBeVisible()
    await phone.getByRole('button', { name: 'Fechar', exact: true }).click()
    const cameras = []
    for (const name of ['Sala', 'Renas', 'Duendes', 'Público']) {
      const camera = await browser.newPage({
        viewport: { width: 390, height: 844 },
        ignoreHTTPSErrors: true,
      })
      camera.on('pageerror', (e) => errors.push(String(e)))
      await camera.goto(secure + '#entrar=' + creds!.tokens.camera)
      await camera.getByPlaceholder('Local', { exact: false }).fill(name)
      if (!cameras.length) {
        await camera.getByRole('checkbox').check()
        await camera.screenshot({ path: info.outputPath('start.png') })
      }
      await camera.getByText('Iniciar direto').click()
      await expect(camera.getByRole('heading', { name: 'Em direto' })).toBeVisible({ timeout: 15000 })
      cameras.push(camera)
    }
    await phone.getByRole('button', { name: /Câmaras/ }).click()
    await expect(phone.getByText('4 de 4 em direto')).toBeVisible()
    await phone.getByText('Mosaico').click()
    await expect(tv.locator('.feed:visible')).toHaveCount(4)
    await expect
      .poll(() =>
        tv
          .locator('.feed video')
          .evaluateAll((v) => v.every((el) => (el as HTMLVideoElement).videoWidth > 0)),
      )
      .toBe(true)
    await tv.screenshot({ path: info.outputPath('grid.png') })
    await phone.screenshot({ path: info.outputPath('remote.png') })
    await phone.getByText('Duelo', { exact: true }).click()
    await expect(tv.locator('.feed:visible')).toHaveCount(2)
    await phone.getByRole('button', { name: /^CAM 03/ }).click()
    await expect(tv.locator('.feed:visible')).toHaveCount(1)
    await expect(tv.locator('.feed:visible')).toContainText('Duendes')
    await phone.getByText('Rodar · 10 s').click()
    await expect(tv.locator('.feed:visible')).toContainText('Sala')
    await expect(tv.locator('.feed:visible')).toContainText('Renas', { timeout: 14000 })
    await phone.getByRole('button', { name: /^CAM 03/ }).click()
    await phone.getByText('Foto de equipa').click()
    await phone.getByText('Tirar foto em 3 s').click()
    await expect(tv.locator('.photo-count')).toBeVisible()
    await expect(tv.locator('.photo-count')).toHaveCount(0, { timeout: 8500 })
    await expect(phone.locator('img.badge').first()).toBeVisible()
    await phone.locator('dialog').getByText('Guardar últimos 15 s').click()
    await expect(phone.getByText('Replay guardado · 4 ângulos')).toBeVisible({ timeout: 35000 })
    await phone.getByText('0,5×', { exact: true }).first().click()
    await expect(tv.locator('.overlay video')).toBeVisible()
    await expect
      .poll(() => tv.locator('.overlay video').evaluate((v: HTMLVideoElement) => v.playbackRate))
      .toBe(0.5)
    await expect
      .poll(() => tv.locator('.overlay video').evaluate((v: HTMLVideoElement) => v.duration))
      .toBeGreaterThan(13)
    await expect
      .poll(() => tv.locator('.overlay video').evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0)
    await phone.getByText('Fechar replay').click()
    await phone.locator('dialog').getByText('Guardar últimos 15 s').click()
    await expect(phone.getByText('0,5×', { exact: true })).toHaveCount(8, { timeout: 35000 })
    await expect(phone.getByLabel('Replay em câmara lenta no fim do duelo')).toBeChecked()
    await phone.getByText('Rodar + marcador', { exact: true }).click()
    await expect(tv.locator('.on-air')).toContainText('Sala')
    await expect(tv.locator('.broadcast .feed:visible')).toHaveCount(4)
    await expect(tv.locator('.race-board .clock')).toBeVisible()
    await expect(tv.locator('.on-air')).toContainText('Renas', { timeout: 14000 })
    await phone.getByRole('button', { name: 'Fechar', exact: true }).click()
    await phone.getByText('Terminou!').first().click()
    await expect(phone.getByText('Guardar resultados')).toBeDisabled()
    await expect(tv.locator('.race-board .arrived')).toHaveCount(1)
    await tv.screenshot({ path: info.outputPath('split.png') })
    await expect(tv.locator('.overlay')).toHaveCount(0)
    await phone.getByText('Terminou!').last().click()
    await expect(phone.getByText('A preparar o replay…')).toBeVisible()
    const videos = tv.locator('.replay video')
    await expect(videos).toHaveCount(4, { timeout: 22000 })
    await expect
      .poll(() =>
        videos.evaluateAll((els: HTMLVideoElement[]) =>
          els.every(
            (v) => v.muted && v.playbackRate === 0.5 && !v.paused && v.currentTime >= v.duration - 5.1,
          ),
        ),
      )
      .toBe(true)
    await tv.screenshot({ path: info.outputPath('finish.png') })
    await phone.getByRole('button', { name: 'Normal · 1×' }).click()
    await expect.poll(() => videos.first().evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1)
    await expect(tv.locator('.overlay')).toHaveCount(0, { timeout: 8500 })
    await expect(phone.getByText('Guardar resultados')).toBeEnabled()
    await phone.getByRole('button', { name: /Câmaras/ }).click()
    await cameras[0].getByText('Desligar câmara').click()
    await expect(phone.getByText('3 de 4 em direto')).toBeVisible()
    await tv.reload()
    await expect(phone.getByText('3 de 4 em direto')).toBeVisible({ timeout: 12000 })
    await expect(tv.locator('.feed:visible video')).toHaveCount(3, { timeout: 12000 })
    expect(errors).toEqual([])
  } finally {
    await browser.close()
  }
})
