import { ArrowRight, Check, Plus, Timer, Target, Users, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { teamColor } from '../game'
import type { Game, Team, Send, Room } from '../types'
import Illustration from './Illustration'

export type Props = { s: Room; send: Send }
export function Badge({ team }: { team: Team }) {
  const photo = team.photo ?? team.solo?.photo
  return photo ? (
    <img className="badge" src={photo} alt={team.name} />
  ) : (
    <span className="badge" style={{ background: teamColor(team.color) }}>
      {team.solo ? <span className="face">{team.solo.avatar}</span> : <Users />}
    </span>
  )
}
export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="row heading">
      <h2>{title}</h2>
      {children}
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <section>
        <Heading title={title}>
          <button className="icon" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </Heading>
        {children}
      </section>
    </dialog>
  )
}
export function GameCard({ g, on, play }: { g: Game; on?: boolean; play: () => void }) {
  const timed = g.type === 'time-based'
  return (
    <button className="game" aria-pressed={on} onClick={play}>
      <div className={'art ' + g.id}>
        <Illustration art={g.id} />
      </div>
      <div className="game-info">
        <div>
          <small>
            {timed ? <Timer /> : <Target />}
            {timed ? 'Tempo' : 'Pontos'}
          </small>
          <h3>{g.name}</h3>
        </div>
        <span className="go">{on === undefined ? <ArrowRight /> : on ? <Check /> : <Plus />}</span>
      </div>
    </button>
  )
}
