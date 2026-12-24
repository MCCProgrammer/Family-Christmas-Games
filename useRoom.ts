import { useCallback, useEffect, useRef, useState } from 'react'
import { change, fresh, load } from './game'
import { type Speaker, type SpeakerCommand, type Room, type Send, type Team } from './types'

const live = !!document.querySelector('meta[name="sala"]')
const token = new URLSearchParams(location.hash.slice(1)).get('entrar') || ''
type Link = {
  role: 'tv' | 'control' | 'solo'
  tokens?: { control: string }
  addresses?: string[]
  port?: number
}
const key = 'christmas-simples'
// The full version of the app keeps its data under other names. Borrow its people and teams
// the first time, with no points, and never write there.
function restore(): Room {
  try {
    const saved = localStorage.getItem(key)
    if (saved) return load(JSON.parse(saved))
    const list = (name: string) => {
      const value = JSON.parse(localStorage.getItem('christmas-' + name) || '[]')
      return Array.isArray(value) ? value : []
    }
    const teams = (list('teams') as Team[]).filter((t) => !t.solo).map((t) => ({ ...t, points: 0 }))
    return load({ members: list('members'), teams })
  } catch {
    /* Storage may be disabled in private browsing. */
  }
  return fresh()
}

export function useRoom() {
  const [room, setRoom] = useState<Room>(restore)
  const [link, setLink] = useState<Link>({ role: live ? 'tv' : 'solo' })
  const [connected, setConnected] = useState(0)
  const [status, setStatus] = useState(live ? 'A ligar à sala…' : '')
  const [screen, setScreen] = useState(false)
  const [offset, setOffset] = useState(0)
  const [warning, setWarning] = useState('')
  const [speaker, setSpeaker] = useState<Speaker>({})
  const [receiver, setReceiver] = useState(false)
  const socket = useRef<WebSocket | null>(null)
  useEffect(() => {
    if (!live) return
    let disposed = false,
      retry: number
    function connect() {
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/simples',
      )
      socket.current = ws
      ws.onopen = () =>
        ws.send(
          JSON.stringify({
            type: 'join',
            token,
            screen: new URLSearchParams(location.search).has('tv'),
            saved: token ? undefined : restore(),
          }),
        )
      ws.onmessage = (e) => {
        if (disposed) return
        const packet = JSON.parse(e.data)
        if (packet.role) return setLink(packet)
        if (packet.speaker) {
          setSpeaker(packet.speaker)
          setReceiver(packet.receiver)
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
      const { members, teams, history, program, duel, countdown, plays } = room
      localStorage.setItem(
        key,
        JSON.stringify({ members, teams, history, program, duel, countdown, plays }),
      )
      setWarning('')
    } catch {
      setWarning('Sem espaço no navegador. Remove algumas fotos para guardar as alterações.')
    }
  }, [room, status, link.role])
  const direct = useCallback((action: SpeakerCommand) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(action))
  }, [])
  const send: Send = (action) => {
    if (!live) setRoom((prev) => change(prev, action))
    else if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(action))
  }
  return {
    room,
    speaker,
    receiver,
    direct,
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
