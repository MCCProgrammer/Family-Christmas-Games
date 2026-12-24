import { useState } from 'react'
import { Play, Shuffle, Plus, X, Trash2 } from 'lucide-react'
import { colors } from '../game'
import { isSolo, roster } from '../program'
import { Heading, Badge, type Props } from './Common'
import { Photo, Portrait } from './Photos'
const leaveSolo = (s: Props['s']) =>
  !(isSolo(s) && s.history.length) ||
  confirm('Passar a jogar em equipas? Os pontos que cada pessoa ganhou sozinha são apagados.')
export function ShuffleButton({ s, send }: Props) {
  const solo = isSolo(s)
  if (s.duel) return null
  return (
    <button
      className="soft"
      onClick={() => {
        if (s.members.length < 2) send({ type: 'view', view: 'setup' })
        else if (
          solo
            ? leaveSolo(s)
            : !s.teams.some((t) => t.members.length) ||
              confirm('Voltar a distribuir todos os jogadores pelas equipas?')
        ) {
          send({ type: 'shuffle' })
          send({ type: 'view', view: 'teams' })
        }
      }}
    >
      <Shuffle />
      Sortear equipas
    </button>
  )
}
export default function TeamManager({ s, send }: Props) {
  const [name, setName] = useState('')
  const [selected, setSelected] = useState('')
  const solo = isSolo(s)
  const teams = s.teams.filter((t) => !t.solo)
  const away = solo ? [] : s.members.filter((m) => !teams.some((t) => t.members.includes(m.id)))
  const color = selected || colors[teams.length % colors.length]
  return (
    <>
      <Heading title="Equipas">
        <ShuffleButton s={s} send={send} />
      </Heading>
      {solo && s.members.length > 0 && (
        <section className="panel stack">
          <h3>A jogar sem equipas</h3>
          <p>
            Cada pessoa é a sua própria equipa. Cria ou sorteia equipas só se quiserem jogar em grupo.
          </p>
        </section>
      )}
      <form
        inert={!!s.duel}
        className="panel line wrap"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && leaveSolo(s)) {
            send({ type: 'team', name, color })
            setName('')
            setSelected('')
          }
        }}
      >
        <div className="line colors">
          {colors.map((c, i) => (
            <button
              type="button"
              key={c}
              aria-label={'Cor ' + (i + 1)}
              aria-pressed={color === c}
              style={{ background: c }}
              onClick={() => setSelected(c)}
            />
          ))}
        </div>
        <input
          placeholder="Nome da equipa"
          aria-label="Nome da equipa"
          maxLength={48}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="primary" disabled={!name.trim()}>
          <Plus />
          Criar equipa
        </button>
      </form>
      <p>
        {s.members.length
          ? teams.length
            ? 'Toca num jogador para o colocar ou retirar da equipa.'
            : ''
          : 'Adiciona primeiro as pessoas em Família.'}
      </p>
      {s.duel && <p>Termina a partida para mudares as equipas.</p>}
      {away.length > 0 && (
        <p role="status">Sem equipa, ainda não jogam: {away.map((m) => m.name).join(', ')}.</p>
      )}
      <div className="grid two" inert={!!s.duel}>
        {teams.map((team) => (
          <article key={team.id} className="panel stack">
            <div className="row">
              <div className="line">
                <Badge team={team} />
                <div>
                  <h3>{team.name}</h3>
                  {team.members.length} em jogo
                </div>
              </div>
              {!s.duel && !s.history.some((h) => h.teamId === team.id) && (
                <button
                  className="icon"
                  aria-label="Eliminar equipa"
                  onClick={() => {
                    if (confirm('Eliminar ' + team.name + '?'))
                      send({ type: 'remove', group: 'teams', id: team.id })
                  }}
                >
                  <Trash2 />
                </button>
              )}
            </div>
            {!!s.members.length && (
              <div className="line wrap">
                {s.members.map((m) => (
                  <button
                    className="pill"
                    aria-pressed={team.members.includes(m.id)}
                    key={m.id}
                    onClick={() => send({ type: 'assign', team: team.id, member: m.id })}
                  >
                    <Portrait member={m} /> {m.name}
                  </button>
                ))}
              </div>
            )}
            <div className="line">
              <Photo team={team} send={send} />
              {team.photo && (
                <button className="text" onClick={() => send({ type: 'photo', team: team.id })}>
                  <X />
                  Retirar foto
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!solo && roster(s).size > 0 && (
        <button
          className="primary next"
          onClick={() => send({ type: 'view', view: s.program ? 'play' : 'games' })}
        >
          <Play />
          {s.program ? 'Continuar a jogar' : 'Preparar jogos'}
        </button>
      )}
    </>
  )
}
