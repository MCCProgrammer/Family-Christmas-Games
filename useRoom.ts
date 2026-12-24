import { useCallback, useEffect, useRef, useState } from 'react'
import { change, fresh, upgrade } from './game'
import {
  emptyStudio,
  type Studio,
  type StudioEvent,
  type StudioCommand,
  type Room,
  type Send,
} from './types'

const live = !!document.querySelector('meta[name="sala"]')
const token = new URLSearchParams(location.hash.slice(1)).get('entrar') || ''
type Link = {
  role: 'tv' | 'guest' | 'control' | 'solo' | 'camera'
  tokens?: { control: string; guest: string; camera: string }
  addresses?: string[]
  port?: number
  cameraPort?: number
  localCert?: boolean
}
function restore(): Room {
  const room = fresh()
  try {
    for (const key of ['members', 'teams', 'games', 'history'] as const) {
      const saved = localStorage.getItem('christmas-' + key)
      if (saved && Array.isArray(JSON.parse(saved))) room[key] = JSON.parse(saved)
    }
    room.plays = JSON.parse(localStorage.getItem('christmas-plays') || 'null') ?? undefined
    room.catalog = Number(localStorage.getItem('christmas-catalog')) || undefined
    const saved = localStorage.getItem('christmas-round')
    if (saved) {
      const round = JSON.parse(saved)
      if (round && room.games.some((g) => g.id === round.game)) room.round = round
    }
  } catch {
    /* Storage may be disabled in private browsing. */
  }
  return upgrade(room)
}

export function useRoom() {
  const [room, setRoom] = useState<Room>(restore)
  const [link, setLink] = useState<Link>({ role: live ? 'tv' : 'solo' })
  const [connected, setConnected] = useState(0)
  const [status, setStatus] = useState(live ? 'A ligar à sala…' : '')
  const [screen, setScreen] = useState(false)
  const [offset, setOffset] = useState(0)
  const [warning, setWarning] = useState('')
  const [studio, setStudio] = useState<Studio>(emptyStudio)
  const [receiver, setReceiver] = useState(false)
  const events = useRef(new Set<(e: StudioEvent) => void>())
  const subscribe = useCallback((cb: (e: StudioEvent) => void) => {
    events.current.add(cb)
    return () => {
      events.current.delete(cb)
    }
  }, [])
  const socket = useRef<WebSocket | null>(null)
  useEffect(() => {
    if (!live) return
    let disposed = false,
      retry: number
    function connect() {
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/sala',
      )
      socket.current = ws
      ws.onopen = () =>
        ws.send(
          JSON.stringify({
            type: 'join',
            token,
            screen: new URLSearchParams(location.search).has('tv'),
            canReceive: true,
            saved: token ? undefined : restore(),
          }),
        )
      ws.onmessage = (e) => {
        if (disposed) return
        const packet = JSON.parse(e.data)
        if (packet.role) {
          if (packet.role === 'camera') setStatus('')
          return setLink(packet)
        }
        if (packet.studio) {
          setStudio(packet.studio)
          setReceiver(packet.receiver)
          return
        }
        if (packet.event) {
          for (const cb of events.current) cb(packet.event)
          return
        }
        if (!packet.room) return setStatus('À espera do computador da TV…')
        setOffset(packet.now - Date.now())
        setRoom(packet.room)
        setConnected(packet.connected)
        setScreen(packet.screen)
        setStatus('')
      }
      ws.onclose = (e) => {
        if (disposed) return
        if (e.code === 4003) return setStatus('Lê o código QR da televisão para entrar na sala.')
        if (e.code === 1009 || e.code === 4002)
          return setStatus('Não foi possível carregar a sala. Verifica os dados guardados.')
        setStatus('Ligação perdida. A tentar novamente…')
        retry = window.setTimeout(connect, 1600)
      }
    }
    connect()
    return () => {
      disposed = true
      clearTimeout(retry)
      socket.current?.close()
    }
  }, [])
  useEffect(() => {
    if (status || !['tv', 'solo'].includes(link.role)) return
    try {
      for (const name of ['members', 'games', 'history', 'teams', 'round', 'plays', 'catalog'] as const)
        localStorage.setItem('christmas-' + name, JSON.stringify(room[name] ?? null))
      setWarning('')
    } catch {
      setWarning('Sem espaço no navegador. Remove algumas fotos para guardar as alterações.')
    }
  }, [room, status, link.role])
  const direct = useCallback((action: StudioCommand) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(action))
  }, [])
  const send: Send = (action) => {
    if (!live) setRoom((prev) => change(prev, action))
    else if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(action))
  }
  return {
    room,
    studio,
    receiver,
    direct,
    subscribe,
    send,
    link,
    connected,
    screen,
    status,
    offset,
    warning,
    token: token || link.tokens?.control,
  }
}
export type Session = ReturnType<typeof useRoom>
