import { Portrait } from './Photos'
import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Cast, Copy, Gamepad2, Snowflake, Wifi } from 'lucide-react'
import type { Session } from '../useRoom'
import { clock, isSolo, rank, plan } from '../game'
import { Badge } from './Common'
import { Timer, Players } from './PlayGame'
import Podium from './Podium'
import Winter from './Winter'

export function CastHelp({ session }: { session: Session }) {
  const { link } = session
  const [ip, setIp] = useState(link.addresses?.[0])
  const [copyStatus, setCopyStatus] = useState('')
  const url = new URL('?tv=' + (ip || ''), location.href).href
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopyStatus('Endereço copiado. Cola-o no Google Chrome.')
    } catch {
      setCopyStatus('Seleciona o endereço acima e copia-o para o Google Chrome.')
    }
  }
  return (
    <div className="stack">
      <p>
        O jogo prepara o ecrã. <b>A transmissão começa no menu do Google Chrome.</b>
      </p>
      <p>
        <b>1. Abre o jogo no Chrome do computador.</b> Se estás na pré-visualização do editor, copia o
        endereço abaixo e cola-o no Chrome.
      </p>
      {link.addresses!.length > 1 && (
        <select
          aria-label="Rede da TV"
          value={ip}
          onChange={(e) => {
            setIp(e.target.value)
            setCopyStatus('')
          }}
        >
          {link.addresses!.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      )}
      <div className="line">
        <input
          aria-label="Endereço da TV"
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
        />
        <button className="soft" onClick={copy} aria-label="Copiar endereço">
          <Copy />
        </button>
      </div>
      {copyStatus && <small role="status">{copyStatus}</small>}
      <a className="btn primary" href={url} target="_blank" rel="noopener">
        <Cast />
        Abrir ecrã da TV
      </a>
      <p>
        <b>
          2. Nesse separador, clica em «Ativar som» e confirma que ouves a música. Abre o menu ⋮ do
          Chrome.
        </b>{' '}
        Escolhe «Transmitir, guardar e partilhar» → «Transmitir». Em «Fontes», seleciona «Transmitir
        separador».
      </p>
      <p>
        <b>3. Seleciona a Xiaomi Box.</b> Mantém o separador aberto e usa a mesma rede Wi-Fi nos dois
        dispositivos.
      </p>
      {session.screen && (
        <small role="status">
          O ecrã do jogo está aberto no computador. Confirma a transmissão no ícone do Chrome junto à
          barra de endereços.
        </small>
      )}
    </div>
  )
}

export default function Screen({ session }: { session: Session }) {
  const { link, connected, room: s, send, offset } = session
  const ip = new URLSearchParams(location.search).get('tv')
  const address = ip && link.addresses?.includes(ip) ? ip : link.addresses?.[0]
  const guest =
    address && link.tokens
      ? 'http://' + address + ':' + link.port + '/#entrar=' + link.tokens.guest
      : null
  const game = s.games.find((g) => g.id === s.round?.game)
  const duel = s.round?.duel
  const timed = game?.type === 'time-based'
  const sorted = [...s.teams].sort((a, b) => b.points - a.points)
  const next = s.round ? plan(s) : undefined
  const results = s.round ? rank(s.round.best, timed) : []
  const title = {
    home: 'Jogos de Natal',
    setup: 'Quem joga?',
    teams: isSolo(s) ? 'Quem joga?' : 'Equipas',
    play: game?.name || 'Duelo',
    games: 'Jogos da noite',
    scoreboard: 'Classificação',
    podium: 'Pódio',
    media: 'Momentos',
  }[s.view]
  if (s.view === 'podium') return <Podium s={s} send={send} display offset={offset} />
  const content = () => {
    if (s.view === 'play' && duel)
      return (
        <>
          {timed ? <Timer duel={duel} offset={offset} /> : <h2>{game?.scoreMetric || 'Pontos'}</h2>}
          <div className={'grid two live-pair' + (duel.teams.length > 2 ? ' crowded' : '')}>
            {duel.teams.map((id) => {
              const team = s.teams.find((t) => t.id === id)!
              return (
                <div className="stack" key={id}>
                  <Badge team={team} />
                  <h2>{team.name}</h2>
                  <Players room={s} ids={duel.players?.[id]} />
                  <strong>
                    {timed
                      ? id in duel.values
                        ? clock(duel.values[id])
                        : duel.started === null
                          ? 'Em pausa'
                          : 'Em jogo'
                      : duel.values[id]}
                  </strong>
                </div>
              )
            })}
          </div>
        </>
      )
    if (s.view === 'play' && results.length && !next?.announce)
      return (
        <div className={'stack tv-list' + (results.length > 5 ? ' crowded' : '')}>
          {results.map((r) => {
            const team = s.teams.find((t) => t.id === r.teamId)!
            return (
              <div className="row" key={team.id}>
                <span className="line">
                  <Badge team={team} />
                  {r.place}º · {team.name}
                </span>
                <b>
                  {timed ? clock(s.round!.best[team.id]) : s.round!.best[team.id]} · +{r.points} pts
                </b>
              </div>
            )
          })}
        </div>
      )
    if (s.view === 'play')
      return (
        <>
          <p>
            {s.round?.drawnAt
              ? 'Sorteio feito! Jogam:'
              : results.length
                ? 'Próximo duelo'
                : game?.description}
          </p>
          <div className={'actions' + (s.round?.drawnAt ? ' drawn' : '')} key={s.round?.drawnAt}>
            {s.teams
              .filter((t) => next?.pair.includes(t.id))
              .map((t) => (
                <span className="line" key={t.id}>
                  <Badge team={t} />
                  {t.name}
                  <Players room={s} ids={next?.players(t)} />
                </span>
              ))}
          </div>
        </>
      )
    if (s.view === 'games')
      return (
        <div className="actions">
          {s.games.map((g) => (
            <span className="line" key={g.id}>
              <Gamepad2 />
              {g.name}
            </span>
          ))}
        </div>
      )
    if (s.view === 'media')
      return (
        <p>
          {s.clips.length
            ? 'A escolher o replay da noite…'
            : 'Envia um vídeo pelo telemóvel para vermos o replay.'}
        </p>
      )
    if (s.view === 'scoreboard' && sorted.length)
      return (
        <div className={'stack tv-list' + (sorted.length > 5 ? ' crowded' : '')}>
          {sorted.map((t) => (
            <div className="row" key={t.id}>
              <span className="line">
                <Badge team={t} />
                {sorted.findIndex((x) => x.points === t.points) + 1}º · {t.name}
              </span>
              <b>{t.points} pts</b>
            </div>
          ))}
        </div>
      )
    return (
      <div className="actions">
        {s.view === 'setup'
          ? s.members.map((m) => (
              <span className="line" key={m.id}>
                <Portrait member={m} /> {m.name}
              </span>
            ))
          : s.teams.map((t) => (
              <div className="stack" key={t.id}>
                <span className="line">
                  <Badge team={t} />
                  {t.name}
                </span>
                {s.view === 'teams' && (
                  <small className="actions">
                    {s.members
                      .filter((m) => t.members.includes(m.id))
                      .map((m) => (
                        <span className="player" key={m.id}>
                          <Portrait member={m} /> {m.name}
                        </span>
                      ))}
                  </small>
                )}
              </div>
            ))}
      </div>
    )
  }
  const lobby = ['home', 'setup', 'teams', 'media'].includes(s.view)
  return (
    <div className={'screen ' + (lobby ? 'lobby' : '')}>
      <div className="row tv-top">
        <span className="line">
          <Snowflake />
          Natal em Família
        </span>
        <span className="line">
          <Wifi />
          {connected} {connected === 1 ? 'telemóvel ligado' : 'telemóveis ligados'}
        </span>
      </div>
      <div className="tv-body">
        <section className="stack">
          <h1>{title}</h1>
          {content()}
        </section>
        {guest && lobby && (
          <aside className="stack">
            <QRCodeSVG value={guest} level="M" marginSize={4} />
            <b>Entra no jogo</b>
            <small>Lê o QR na mesma rede Wi-Fi</small>
          </aside>
        )}
      </div>
      {lobby && <Winter />}
    </div>
  )
}
