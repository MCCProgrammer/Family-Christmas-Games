import { useState } from 'react'
import { ArrowRight, Plus, X } from 'lucide-react'
import { avatars } from '../game'
import { Heading, type Props } from './Common'
export default function MemberManager({ s, send }: Props) {
  const [avatar, setAvatar] = useState(avatars[0])
  const [name, setName] = useState('')
  return (
    <>
      <Heading title="Quem joga?">
        <button className="text" onClick={() => send({ type: 'view', view: 'teams' })}>
          Equipas <ArrowRight />
        </button>
      </Heading>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) {
            send({ type: 'member', name, avatar })
            setName('')
            setAvatar(avatars[(avatars.indexOf(avatar) + 1) % avatars.length])
          }
        }}
      >
        <div className="line avatars">
          {avatars.map((icon) => (
            <button
              type="button"
              key={icon}
              aria-pressed={avatar === icon}
              onClick={() => setAvatar(icon)}
            >
              {icon}
            </button>
          ))}
        </div>
        <div className="line">
          <input
            autoFocus
            aria-label="Nome"
            placeholder="Nome do jogador"
            maxLength={48}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="primary" disabled={!name.trim()}>
            <Plus />
            Adicionar
          </button>
        </div>
      </form>
      <Heading title={'Jogadores · ' + s.members.length} />
      <div className="grid">
        {s.members.map((m) => (
          <div className="panel row" key={m.id}>
            <b>
              {m.avatar} {m.name}
            </b>
            <button
              className="icon"
              aria-label={'Remover ' + m.name}
              onClick={() => send({ type: 'remove', group: 'members', id: m.id })}
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      {!s.members.length && (
        <p>Adiciona os jogadores para sortear equipas ou cria as equipas diretamente.</p>
      )}
    </>
  )
}
