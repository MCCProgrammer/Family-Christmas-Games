import { useState } from 'react'
import { ArrowRight, Pencil, Play, Plus, X } from 'lucide-react'
import { PhotoPicker, Portrait } from './Photos'
import { avatars } from '../game'
import { isSolo, roster } from '../program'
import { Heading, type Props } from './Common'
import type { Member } from '../types'

// Tap the name, type and press Enter. Leaving the field also saves, Escape does not.
function Name({ member: m, send }: { member: Member; send: Props['send'] }) {
  const [editing, setEditing] = useState(false)
  if (!editing)
    return (
      <button
        type="button"
        className="rename"
        aria-label={'Editar nome de ' + m.name}
        onClick={() => setEditing(true)}
      >
        {m.name}
        <Pencil />
      </button>
    )
  return (
    <input
      autoFocus
      className="rename"
      aria-label={'Novo nome de ' + m.name}
      maxLength={48}
      defaultValue={m.name}
      enterKeyHint="done"
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.value = m.name
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
      }}
      onBlur={(e) => {
        const name = e.target.value.trim()
        if (name && name !== m.name) send({ type: 'rename', id: m.id, name })
        setEditing(false)
      }}
    />
  )
}
export default function MemberManager({ s, send }: Props) {
  const [avatar, setAvatar] = useState(avatars[0])
  const [photo, setPhoto] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const solo = isSolo(s)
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
          if (name.trim() && !busy) {
            send({ type: 'member', name, avatar, photo })
            setPhoto(undefined)
            setName('')
            setAvatar(avatars[(avatars.indexOf(avatar) + 1) % avatars.length])
          }
        }}
      >
        <div className="line wrap">
          {photo && <img className="portrait preview" src={photo} alt="Pré-visualização" />}
          <PhotoPicker
            portrait
            label={photo ? 'Trocar foto' : 'Foto do jogador'}
            onPhoto={setPhoto}
            onBusy={setBusy}
          />
          {photo && (
            <button className="text" type="button" onClick={() => setPhoto(undefined)}>
              Usar ícone
            </button>
          )}
        </div>
        {photo ? (
          <small>A foto fica visível na sala e guardada no computador da TV.</small>
        ) : (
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
        )}
        <div className="line">
          <input
            autoFocus
            aria-label="Nome"
            placeholder="Nome do jogador"
            maxLength={48}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="primary" disabled={!name.trim() || busy}>
            <Plus />
            Adicionar
          </button>
        </div>
      </form>
      {roster(s).size > 0 && (
        <section className="panel row wrap">
          <span>
            <b>Prontos a jogar.</b>{' '}
            {solo
              ? 'Cada pessoa joga por si e ganha os seus próprios pontos.'
              : 'Cada pessoa joga pela sua equipa.'}
          </span>
          <button
            className="primary"
            onClick={() => send({ type: 'view', view: s.program ? 'play' : 'games' })}
          >
            <Play />
            {s.program ? 'Continuar a jogar' : 'Preparar jogos'}
          </button>
        </section>
      )}
      <Heading title={'Jogadores · ' + s.members.length} />
      <div className="grid members">
        {s.members.map((m) => (
          <div className="panel row" key={m.id}>
            <b className="line">
              <Portrait member={m} /> <Name member={m} send={send} />
            </b>
            <div className="line">
              <PhotoPicker
                portrait
                label={(m.photo ? 'Trocar foto de ' : 'Foto de ') + m.name}
                compact
                onPhoto={(photo) => {
                  if (
                    confirm(
                      'Mostrar esta foto de ' + m.name + ' na sala e guardá-la no computador da TV?',
                    )
                  )
                    send({ type: 'memberPhoto', id: m.id, photo })
                }}
              />
              {m.photo && (
                <button className="text" onClick={() => send({ type: 'memberPhoto', id: m.id })}>
                  Usar ícone
                </button>
              )}
              {!s.duel && (
                <button
                  className="icon"
                  aria-label={'Remover ' + m.name}
                  onClick={() => {
                    if (
                      !s.history.some((h) => h.teamId === 'solo-' + m.id) ||
                      confirm('Remover ' + m.name + ' e apagar os seus pontos?')
                    )
                      send({ type: 'remove', group: 'members', id: m.id })
                  }}
                >
                  <X />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {!s.members.length && <p>Adiciona as pessoas e começa a jogar. As equipas são opcionais.</p>}
    </>
  )
}
