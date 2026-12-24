import { useState } from 'react'
import {
  Camera,
  Video,
  Grid2X2,
  QrCode,
  Columns2,
  Tv,
  Repeat,
  Play,
  X,
  SkipForward,
  Clapperboard,
  TimerReset,
  Radio,
} from 'lucide-react'
import { ShuffleButton } from './TeamManager'
import { isSolo } from '../game'
import { camName } from './Dashcam'
import { Modal, Heading } from './Common'
import type { Session } from '../useRoom'
import type { Layout } from '../types'

const modes = [
  ['off', 'Jogo', Tv],
  ['grid', 'Mosaico', Grid2X2],
  ['pair', 'Duelo', Columns2],
  ['rotate', 'Rodar · 10 s', Repeat],
  ['split', 'Rodar + marcador', Columns2],
] as const

export function Director({ session }: { session: Session }) {
  const { studio, room: s, direct, send } = session
  const [team, setTeam] = useState('')
  const [camera, setCamera] = useState(0)
  const { cameras, layout, focus, auto, saving, screen } = studio
  const active = cameras.filter((c) => c.ready)
  const selected = active.find((c) => c.id === camera) || active[0]
  const target = s.teams.find((t) => t.id === team) || s.teams[0]
  const switchTo = (layout: Layout, focus?: number) => direct({ type: 'layout', layout, focus })
  const clips = s.clips.filter((c) => c.camera).sort((a, b) => b.at! - a.at! || a.camera! - b.camera!)
  return (
    <div className="stack director">
      <div className="row">
        <b>{active.length} de 4 em direto</b>
        <span>{screen ? 'Ecrã aberto' : 'Sem ecrã da TV'}</span>
      </div>
      {screen && (
        <button className="soft" onClick={() => switchTo(layout === 'invite' ? 'off' : 'invite')}>
          <QrCode />
          {layout === 'invite' ? 'Fechar QR na TV' : 'Mostrar QR das câmaras na TV'}
        </button>
      )}
      {!screen && <p>No Chrome do Mac, abre o ecrã da TV para receber o vídeo.</p>}
      {!cameras.length && (
        <p>
          No Mac, escolhe «Ligar telemóvel» → «Dashcam» para preparar o certificado HTTPS. Depois, lê o
          QR em cada telemóvel que vai filmar.
        </p>
      )}
      {!!cameras.length && (
        <>
          <div className="modes">
            {modes.map(([mode, title, Icon]) => (
              <button
                key={mode}
                className="pill"
                aria-pressed={layout === mode}
                disabled={mode === 'pair' && cameras.length < 2}
                onClick={() => switchTo(mode)}
              >
                <Icon />
                {title}
              </button>
            ))}
          </div>
          {cameras.map((c) => (
            <div key={c.id} className="row">
              <button
                className="pill camera-choice"
                aria-pressed={layout === 'single' && focus === c.id}
                onClick={() => switchTo('single', c.id)}
              >
                <Video />
                {camName(c.id)} {c.name}
                <span>{c.ready ? 'Em direto' : 'A ligar…'}</span>
              </button>
              <button
                className="icon"
                aria-label={'Desligar ' + camName(c.id)}
                onClick={() => {
                  if (confirm('Desligar ' + camName(c.id) + '?')) direct({ type: 'release', id: c.id })
                }}
              >
                <X />
              </button>
            </div>
          ))}
          <small>
            Toca numa câmara para a ampliar. «Duelo» mostra as duas primeiras. «Jogo» volta ao marcador e
            mantém as câmaras ligadas. «Rodar + marcador» alterna o ângulo principal a cada 10 segundos e
            mostra os tempos à direita.
          </small>
          <button
            className="primary"
            disabled={!active.length || !!saving || studio.preparing}
            onClick={() => direct({ type: 'capture' })}
          >
            <Clapperboard />
            Guardar últimos 15 s
          </button>
          <label className="line">
            <input
              type="checkbox"
              checked={studio.autoFinish}
              onChange={(e) => direct({ type: 'autoFinish', on: e.target.checked })}
            />
            Replay em câmara lenta no fim do duelo
          </label>
          <label className="line">
            <input
              type="checkbox"
              checked={auto}
              disabled={!auto && !active.some((c) => c.audio)}
              onChange={(e) => direct({ type: 'auto', on: e.target.checked })}
            />{' '}
            Guardar picos de som
          </label>
          {!active.some((c) => c.audio) && (
            <small>Ativa o microfone numa dashcam para detetar picos.</small>
          )}
          {studio.notice && <b role="status">{studio.notice}</b>}
          {selected && target && (
            <details>
              <summary>Foto de equipa</summary>
              <div className="stack">
                <select
                  aria-label="Câmara da foto"
                  value={selected.id}
                  onChange={(e) => setCamera(Number(e.target.value))}
                >
                  {active.map((c) => (
                    <option key={c.id} value={c.id}>
                      {camName(c.id)} {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Equipa da foto"
                  value={target.id}
                  onChange={(e) => setTeam(e.target.value)}
                >
                  {s.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  className="soft"
                  disabled={!!studio.shot}
                  onClick={() => {
                    if (!target.photo || confirm('Substituir a foto desta equipa?'))
                      direct({ type: 'takePhoto', camera: selected.id, team: target.id })
                  }}
                >
                  <Camera />
                  Tirar foto em 3 s
                </button>
              </div>
            </details>
          )}
        </>
      )}
      {clips.length > 0 && (
        <>
          <h3>Replays</h3>
          {clips.map((clip, i) => (
            <div key={clip.id} className="stack">
              {clips[i - 1]?.at !== clip.at && (
                <small>
                  {new Date(clip.at!).toLocaleTimeString('pt-PT')} · {clip.game}
                </small>
              )}
              <div className="row">
                <b>
                  {camName(clip.camera!)} {clip.name}
                </b>
                <div className="line">
                  <button className="soft" onClick={() => send({ type: 'replay', id: clip.id })}>
                    <Play />
                    TV
                  </button>
                  <button
                    className="soft"
                    onClick={() => send({ type: 'replay', id: clip.id, slow: true })}
                  >
                    <TimerReset />
                    0,5×
                  </button>
                </div>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

export function CameraButton({ session }: { session: Session }) {
  const [open, setOpen] = useState(false)
  const total = session.studio.cameras.filter((c) => c.ready).length
  return (
    <>
      <button className="soft camera-btn" onClick={() => setOpen(true)}>
        <Radio />
        Câmaras{total ? ' · ' + total : ''}
      </button>
      {open && !session.room.replay && (
        <Modal title="Câmaras" close={() => setOpen(false)}>
          <Director session={session} />
        </Modal>
      )}
    </>
  )
}

export function Remote({ session }: { session: Session }) {
  const { room: s, send } = session
  const last = s.history.at(-1)?.gameId
  const index = s.games.findIndex((g) => g.id === (s.round?.game || last))
  const next = s.games[(index + 1) % s.games.length]
  function advance() {
    if (s.round) {
      if (
        (s.round.duel || Object.keys(s.round.best).length) &&
        !confirm('Passar ao próximo jogo e descartar resultados por atribuir?')
      )
        return
      send({ type: 'discard' })
    }
    send({ type: 'select', id: next.id })
  }
  return (
    <div className="remote-bar">
      <CameraButton session={session} />
      {next && (
        <button className="soft" onClick={advance} title={next.name}>
          <SkipForward />
          Próximo jogo
        </button>
      )}
      {session.studio.cameras.some((c) => c.ready) && (
        <button
          className="soft instant"
          disabled={!!session.studio.saving || session.studio.preparing}
          onClick={() => session.direct({ type: 'capture' })}
        >
          <Clapperboard />
          {session.studio.saving ? 'A guardar…' : 'Guardar últimos 15 s'}
        </button>
      )}
    </div>
  )
}

export function RemoteHome({ session }: { session: Session }) {
  const { room: s, send } = session
  const game = s.games.find((g) => g.id === s.round?.game)
  return (
    <>
      <div className="remote-status stack">
        <small>NO ECRÃ DA TV</small>
        <h2>{game?.name || 'Jogos de Natal'}</h2>
        <span>
          {s.teams.length} {isSolo(s) ? 'pessoas' : 'equipas'} · {s.games.length} jogos
        </span>
        {game ? (
          <button className="primary" onClick={() => send({ type: 'view', view: 'play' })}>
            <Play />
            Continuar jogo
          </button>
        ) : s.teams.length < 2 ? (
          <button
            className="primary"
            onClick={() => send({ type: 'view', view: isSolo(s) ? 'setup' : 'teams' })}
          >
            {isSolo(s) ? 'Adicionar pessoas' : 'Preparar equipas'}
          </button>
        ) : (
          <button className="primary" onClick={() => send({ type: 'view', view: 'scoreboard' })}>
            Mostrar classificação
          </button>
        )}
      </div>
      <Heading title="Escolher jogo" />
      <div className="stack">
        {s.games.map((g) => (
          <button
            key={g.id}
            className="row panel"
            onClick={() => {
              if (game && game.id !== g.id) {
                if (!confirm('Mudar de jogo e perder os resultados por atribuir?')) return
                send({ type: 'discard' })
              }
              send(game?.id === g.id ? { type: 'view', view: 'play' } : { type: 'select', id: g.id })
            }}
          >
            <span>{g.name}</span>
            <Play />
          </button>
        ))}
        <ShuffleButton s={s} send={send} />
      </div>
    </>
  )
}
