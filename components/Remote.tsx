import { ShuffleButton } from './TeamManager'
import { PlayButton } from './GameManager'
import { gameOf } from '../game'
import { current, isSolo, label } from '../program'
import type { Session } from '../useRoom'

export function RemoteHome({ session }: { session: Session }) {
  const { room: s, send } = session
  const match = current(s)
  return (
    <>
      <div className="remote-status stack">
        <small>{match ? (s.duel ? 'A JOGAR' : 'A SEGUIR') : 'NO ECRÃ DA TV'}</small>
        <h2>{gameOf(match)?.name || 'Jogos de Natal'}</h2>
        <span>
          {match
            ? label(s, match)
            : s.members.length + ' pessoas' + (isSolo(s) ? '' : ' · ' + s.teams.length + ' equipas')}
        </span>
        <PlayButton s={s} send={send} />
      </div>
      <div className="stack">
        <button className="soft" onClick={() => send({ type: 'view', view: 'scoreboard' })}>
          Mostrar classificação
        </button>
        <ShuffleButton s={s} send={send} />
      </div>
    </>
  )
}
