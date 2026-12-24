import { Portrait } from './Photos'
import { useState } from 'react'
import { Cast, Copy, Gamepad2, Snowflake, Wifi } from 'lucide-react'
import type { Session } from '../useRoom'
import { clock, gameOf, games } from '../game'
import { contenders, current, isSolo, label } from '../program'
import { Badge } from './Common'
import { Timer, Players, lastResult } from './PlayGame'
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
  const { connected, room: s, send, offset } = session
  const { duel, program } = s
  const match = current(s)
  const game = gameOf(match)
  const timed = game?.type === 'time-based'
  const sorted = [...s.teams].sort((a, b) => b.points - a.points)
  const sides = match ? contenders(s, match) : []
  const last = lastResult(s)
  const title = {
    home: 'Jogos de Natal',
    setup: 'Quem joga?',
    teams: isSolo(s) ? 'Quem joga?' : 'Equipas',
    play: game?.name || 'Programa completo!',
    games: program ? 'Programa' : 'Jogos da noite',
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
          <div className={'grid two live-pair' + (sides.length > 2 ? ' crowded' : '')}>
            {sides.map(({ id, team, players }) => {
              return (
                <div className="stack" key={id}>
                  <Badge team={team} />
                  <h2>{team.name}</h2>
                  <Players room={s} ids={players} />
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
    if (s.view === 'play' && match)
      return (
        <>
          {last && (
            <p className="last-result">
              {last.sides.map((side) => side.name + ' +' + side.points).join(' · ')}
            </p>
          )}
          <p>{game?.description}</p>
          <div className="actions drawn" key={match.id}>
            {sides.map(({ id, team, players }) => (
              <span className="line" key={id}>
                <Badge team={team} />
                {team.name}
                <Players room={s} ids={players} />
              </span>
            ))}
          </div>
          <small className="upcoming">
            Partida {program!.done.length + 1} de {program!.done.length + program!.queue.length}
            {program!.queue[1] &&
              ' · Depois: ' + gameOf(program!.queue[1])?.name + ', ' + label(s, program!.queue[1])}
          </small>
        </>
      )
    if (s.view === 'games' && program?.queue.length)
      return (
        <div className="stack tv-list">
          {program.queue.slice(0, 5).map((m) => (
            <div className="row" key={m.id}>
              <b>{gameOf(m)?.name}</b>
              <span>{label(s, m)}</span>
            </div>
          ))}
        </div>
      )
    if (s.view === 'games')
      return (
        <div className="actions">
          {games.map((g) => (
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
            : 'Envia um vídeo pelo comando para vermos o replay.'}
        </p>
      )
    if (['scoreboard', 'play'].includes(s.view) && sorted.length)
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
      </div>
      {lobby && <Winter />}
    </div>
  )
}
