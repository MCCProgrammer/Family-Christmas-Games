import { useState } from 'react'
import { Shuffle, Camera, Plus, X, Trash2 } from 'lucide-react'
import { colors } from '../game'
import { Heading, Badge, type Props } from './Common'
import type { Team, Send } from '../types'

async function compress(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 360
    const scale = Math.max(480 / img.width, 360 / img.height)
    const w = img.width * scale,
      h = img.height * scale
    canvas.getContext('2d')!.drawImage(img, (480 - w) / 2, (360 - h) / 2, w, h)
    const result = canvas.toDataURL('image/jpeg', 0.78)
    return result.length < 140000 ? result : canvas.toDataURL('image/jpeg', 0.48)
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function Photo({ team, send }: { team: Team; send: Send }) {
  return (
    <label className="btn soft">
      <Camera />
      {team.photo ? 'Trocar foto' : 'Foto da equipa'}
      <input
        className="file"
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            const photo = await compress(file)
            if (
              confirm('Mostrar esta foto de ' + team.name + ' na sala e guardá-la no computador da TV?')
            )
              send({ type: 'photo', team: team.id, photo })
          } catch {
            alert('Não foi possível ler a foto. Tenta uma imagem JPEG ou PNG.')
          }
        }}
      />
    </label>
  )
}
export function ShuffleButton({ s, send }: Props) {
  return (
    <button
      className="soft"
      onClick={() => {
        if (s.members.length < 2) send({ type: 'view', view: 'setup' })
        else if (
          !s.teams.some((t) => t.members.length) ||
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
  const color = selected || colors[s.teams.length % colors.length]
  return (
    <>
      <Heading title="Equipas">
        <ShuffleButton s={s} send={send} />
      </Heading>
      <form
        className="panel line wrap"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) {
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
          ? 'Toca num jogador para o colocar ou retirar da equipa.'
          : 'Podes jogar só com nomes de equipas ou adicionar jogadores em Família.'}
      </p>
      <div className="grid two">
        {s.teams.map((team) => (
          <article key={team.id} className="panel stack">
            <div className="row">
              <div className="line">
                <Badge team={team} />
                <div>
                  <h3>{team.name}</h3>
                  {team.members.length} em jogo
                </div>
              </div>
              {!s.round && !s.history.some((h) => h.teamId === team.id) && (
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
                    {m.avatar} {m.name}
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
      {s.round && (
        <button
          className="primary next"
          disabled={s.teams.length < 2}
          onClick={() => send({ type: 'view', view: 'play' })}
        >
          Voltar ao duelo
        </button>
      )}
    </>
  )
}
