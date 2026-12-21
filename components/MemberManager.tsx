import { useState } from 'react'
import { ArrowRight, Plus, X } from 'lucide-react'
import { PhotoPicker, Portrait } from './Photos'
import { avatars } from '../game'
import { Heading, type Props } from './Common'
export default function MemberManager({ s, send }: Props) {
  const [avatar, setAvatar] = useState(avatars[0])
  const [photo, setPhoto] = useState<string>()
  const [busy, setBusy] = useState(false)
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
      <Heading title={'Jogadores · ' + s.members.length} />
      <div className="grid members">
        {s.members.map((m) => (
          <div className="panel row" key={m.id}>
            <b className="line">
              <Portrait member={m} /> {m.name}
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
              <button
                className="icon"
                aria-label={'Remover ' + m.name}
                onClick={() => send({ type: 'remove', group: 'members', id: m.id })}
              >
                <X />
              </button>
            </div>
          </div>
        ))}
      </div>
      {!s.members.length && (
        <p>Adiciona os jogadores para sortear equipas ou cria as equipas diretamente.</p>
      )}
    </>
  )
}
