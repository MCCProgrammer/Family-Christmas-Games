import { useState } from 'react'
import { Plus, Trash2, ArrowRight } from 'lucide-react'
import { GameCard, Heading, Modal, type Props } from './Common'
export function GameGrid({ s, send, home = false }: Props & { home?: boolean }) {
  return (
    <div className="grid">
      {(home ? s.games.slice(0, 4) : s.games).map((g) => (
        <div key={g.id} className="game-wrap">
          <GameCard
            g={g}
            play={() => {
              if (s.round && s.round.game !== g.id) {
                if (!confirm('Abandonar o jogo atual e perder os resultados por atribuir?')) return
                send({ type: 'discard' })
              }
              send(
                s.round?.game === g.id ? { type: 'view', view: 'play' } : { type: 'select', id: g.id },
              )
            }}
          />
          {!home && s.round?.game !== g.id && !s.history.some((h) => h.gameId === g.id) && (
            <button
              className="icon remove"
              aria-label={'Eliminar ' + g.name}
              onClick={() => {
                if (confirm('Eliminar ' + g.name + '?'))
                  send({ type: 'remove', group: 'games', id: g.id })
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
export default function GameManager({ s, send }: Props) {
  const [open, setOpen] = useState(false)
  const [timed, setTimed] = useState(false)
  return (
    <>
      <Heading title="Jogos">
        <button className="primary" onClick={() => setOpen(true)}>
          <Plus />
          Novo jogo
        </button>
      </Heading>
      {s.round && (
        <button className="soft resume" onClick={() => send({ type: 'view', view: 'play' })}>
          Continuar {s.games.find((g) => g.id === s.round?.game)?.name}
          <ArrowRight />
        </button>
      )}
      {!s.games.length && <p>Cria o primeiro jogo da noite.</p>}
      <GameGrid s={s} send={send} />
      {open && (
        <Modal title="Novo jogo" close={() => setOpen(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const name = String(data.get('name')).trim()
              if (!name) return
              send({
                type: 'game',
                game: {
                  name,
                  type: timed ? 'time-based' : 'points-only',
                  scoreMetric: String(data.get('metric') || ''),
                  description: String(data.get('rules')),
                },
              })
              setOpen(false)
            }}
          >
            <input name="name" required maxLength={48} placeholder="Nome do jogo" autoFocus />
            <select
              aria-label="Tipo de jogo"
              value={timed ? 'time' : 'points'}
              onChange={(e) => setTimed(e.target.value === 'time')}
            >
              <option value="points">Pontos · ganha quem tiver mais</option>
              <option value="time">Tempo · ganha quem terminar primeiro</option>
            </select>
            {!timed && <input name="metric" placeholder="O que se conta? Ex. acertos" maxLength={36} />}
            <textarea name="rules" rows={4} maxLength={500} placeholder="Como se joga?" />
            <button className="primary">Adicionar jogo</button>
          </form>
        </Modal>
      )}
    </>
  )
}
