import { Camera } from 'lucide-react'
import type { Member, Team, Send } from '../types'

export function Portrait({ member }: { member: Member }) {
  return member.photo ? (
    <img className="portrait" src={member.photo} alt="" />
  ) : (
    <span>{member.avatar}</span>
  )
}

// Crop portraits to a square, but keep everyone in frame for group photos.
export function snapshot(source: HTMLVideoElement | HTMLImageElement, portrait = false) {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight
  const canvas = document.createElement('canvas')
  const scale = portrait ? 192 / Math.min(width, height) : Math.min(800 / width, 600 / height, 1)
  const w = width * scale,
    h = height * scale
  canvas.width = portrait ? 192 : Math.max(1, Math.round(w))
  canvas.height = portrait ? 192 : Math.max(1, Math.round(h))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#103f36'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  for (const quality of [0.85, 0.72, 0.55, 0.38, 0.2, 0.1]) {
    const photo = canvas.toDataURL('image/jpeg', quality)
    if (photo.length < (portrait ? 40000 : 140000)) return photo
  }
  throw new Error('Imagem demasiado grande')
}

export function PhotoPicker({
  label,
  portrait,
  compact,
  onPhoto,
  onBusy,
}: {
  label: string
  portrait?: boolean
  compact?: boolean
  onPhoto: (photo: string) => void
  onBusy?: (busy: boolean) => void
}) {
  return (
    <label className={compact ? 'btn icon' : 'btn soft'} title={label}>
      <Camera />
      {!compact && label}
      <input
        className="file"
        aria-label={label}
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          const url = URL.createObjectURL(file)
          onBusy?.(true)
          try {
            const img = new Image()
            img.src = url
            await img.decode()
            onPhoto(snapshot(img, portrait))
          } catch {
            alert('Não foi possível ler a foto. Tenta uma imagem JPEG ou PNG.')
          } finally {
            URL.revokeObjectURL(url)
            onBusy?.(false)
          }
        }}
      />
    </label>
  )
}

export function Photo({ team, send }: { team: Team; send: Send }) {
  return (
    <PhotoPicker
      label={team.photo ? 'Trocar foto' : team.solo ? 'Foto de ' + team.name : 'Foto da equipa'}
      onPhoto={(photo) => {
        if (confirm('Mostrar esta foto de ' + team.name + ' na sala e guardá-la no computador da TV?'))
          send({ type: 'photo', team: team.id, photo })
      }}
    />
  )
}
