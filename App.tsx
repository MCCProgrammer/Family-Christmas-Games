import { useState, useEffect } from 'react'
import {
  ArrowRight,
  Cast,
  Check,
  CircleHelp,
  Clapperboard,
  Gamepad2,
  House,
  Maximize,
  Minimize,
  Settings,
  Smartphone,
  Snowflake,
  Trophy,
  Users,
  Flag,
  Wifi,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useRoom, type Session } from './useRoom'
import { type View } from './types'
import { games } from './game'
import { isSolo } from './program'
import MemberManager from './components/MemberManager'
import TeamManager, { ShuffleButton } from './components/TeamManager'
import GameManager, { PlayButton } from './components/GameManager'
import Soundtrack, { SoundControls } from './components/Soundtrack'
import PlayGame, { Countdown } from './components/PlayGame'
import Scoreboard from './components/Scoreboard'
import Podium from './components/Podium'
import Winter from './components/Winter'
import { Media, Replay } from './components/Media'
import { GameCard, Heading, Modal, type Props } from './components/Common'
import Screen, { CastHelp } from './components/Screen'
import { RemoteHome } from './components/Remote'
import './style.css'
import './studio.css'
import './show.css'

const tabs = [
  ['home', 'Início', House],
  ['setup', 'Família', Users],
  ['teams', 'Equipas', Flag],
  ['games', 'Jogos', Gamepad2],
  ['scoreboard', 'Classificação', Trophy],
  ['media', 'Momentos', Clapperboard],
] as const
function Home({ s, send }: Props) {
  return (
    <>
      <section className="hero">
        <Winter />
        <div className="welcome">
          <div className="edition">
            <Snowflake /> Edição {new Date().getFullYear()}
          </div>
          <h1>
            Jogos de <em>Natal</em>
          </h1>
          <div className="stats">
            <span>
              <Users />
              {s.members.length} {s.members.length === 1 ? 'jogador' : 'jogadores'}
            </span>
            {!isSolo(s) && (
              <span>
                <Flag />
                {s.teams.length} {s.teams.length === 1 ? 'equipa' : 'equipas'}
              </span>
            )}
            <span>
              <Gamepad2 />
              {games.length} jogos
            </span>
          </div>
          <div className="line hero-actions">
            <PlayButton s={s} send={send} />
            <ShuffleButton s={s} send={send} />
          </div>
        </div>
      </section>
      <Heading title="Jogos da noite">
        <button className="text" onClick={() => send({ type: 'view', view: 'games' })}>
          {s.program ? 'Ver programa' : 'Preparar'} <ArrowRight />
        </button>
      </Heading>
      <div className="grid">
        {games.map((g) => (
          <GameCard key={g.id} g={g} play={() => send({ type: 'view', view: 'games' })} />
        ))}
      </div>
    </>
  )
}
function Pair({ session }: { session: Session }) {
  const { link, connected } = session
  const [address, setAddress] = useState(link.addresses?.[0])
  if (!link.tokens)
    return (
      <div className="stack">
        <p>Para ligar o comando, inicia a sala na pasta do projeto no computador da TV.</p>
        <code>npm start</code>
        <p>Abre http://localhost:3000 e escolhe «Ligar comando».</p>
      </div>
    )
  if (!address) return <p>Liga o computador à rede Wi-Fi e volta a iniciar a sala.</p>
  const url = 'http://' + address + ':' + link.port + '/#entrar=' + link.tokens.control
  return (
    <div className="stack pair">
      <p>
        Este código permite controlar a TV e alterar os resultados. Mostra-o só a quem vai conduzir os
        jogos.
      </p>
      <QRCodeSVG value={url} size={230} level="M" marginSize={3} />
      <b>Lê o QR com a câmara do telemóvel.</b>
      <small>Usa a mesma rede Wi-Fi privada.</small>
      {link.addresses!.length > 1 && (
        <select
          aria-label="Endereço do computador"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        >
          {link.addresses!.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      )}
      <span className="line">
        <Wifi /> {connected} {connected === 1 ? 'telemóvel ligado' : 'telemóveis ligados'}
      </span>
    </div>
  )
}
export default function App() {
  const session = useRoom()
  const { room: s, send, status, warning, link, connected, offset } = session
  const [modal, setModal] = useState<'pair' | 'settings' | 'cast' | null>(null)
  const [full, setFull] = useState(false)
  const mobile = link.role === 'control'
  const go = (view: View) => send({ type: 'view', view })
  const props = { s, send }
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [s.view, !!s.duel])
  useEffect(() => {
    setModal(null)
  }, [s.view, s.replay?.at])
  if (status)
    return (
      <div className="overlay stack">
        <Snowflake size={46} />
        <h3>{status}</h3>
      </div>
    )
  if (link.role === 'tv' && new URLSearchParams(location.search).has('tv'))
    return (
      <>
        {session.receiver && <Soundtrack session={session} tv />}
        {s.view === 'play' && <Countdown at={s.duel?.goAt} offset={offset} />}
        <Screen session={session} />
        {s.view !== 'podium' && s.replay && <Replay key={s.replay.at} session={session} />}
      </>
    )
  const content = () => {
    switch (s.view) {
      case 'home':
        return link.role === 'control' ? <RemoteHome session={session} /> : <Home {...props} />
      case 'setup':
        return <MemberManager {...props} />
      case 'teams':
        return <TeamManager {...props} />
      case 'scoreboard':
        return <Scoreboard {...props} />
      case 'podium':
        return <Podium {...props} offset={offset} remote={session.screen || mobile} />
      case 'play':
        if (s.program) return <PlayGame {...props} offset={offset} />
      case 'games':
        return <GameManager {...props} />
      case 'media':
        return null
    }
  }
  return (
    <div>
      {!mobile && !session.screen && <Soundtrack session={session} tv={false} />}
      {s.view === 'play' && <Countdown at={s.duel?.goAt} offset={offset} />}
      <header>
        <div className="bar">
          <button className="brand" onClick={() => go('home')}>
            <span>
              <Snowflake />
            </span>
            Natal em Família
          </button>
          <nav>
            {tabs.map(([view, name, Icon]) => (
              <button
                key={view}
                aria-current={
                  view === s.view || (view === 'games' && s.view === 'play') ? 'page' : undefined
                }
                onClick={() => go(view)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="line tools">
            {!mobile ? (
              <button className="connect" title="Ligar comando" onClick={() => setModal('pair')}>
                <Smartphone />
                <span>{connected ? 'Ligados (' + connected + ')' : 'Ligar comando'}</span>
              </button>
            ) : (
              <span className="line">
                <Check />
                Comando
              </span>
            )}
            {link.role === 'tv' && (
              <button
                className="icon"
                title="Como transmitir para a TV"
                onClick={() => setModal('cast')}
              >
                <Cast />
              </button>
            )}
            {!mobile && document.fullscreenEnabled && (
              <button
                className="icon"
                title={full ? 'Sair do ecrã inteiro' : 'Ecrã inteiro'}
                onClick={() =>
                  full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </div>
        </div>
      </header>
      <main>
        {['home', 'play', 'podium', 'scoreboard'].includes(s.view) && (
          <SoundControls session={session} />
        )}
        {warning && <p role="alert">{warning}</p>}
        {s.duel && s.view !== 'play' && s.view !== 'home' && (
          <button className="soft resume" onClick={() => go('play')}>
            Voltar à partida <ArrowRight />
          </button>
        )}
        {content()}
        <Media session={session} />
        {!mobile && (
          <footer>
            <button className="text" onClick={() => setModal('settings')}>
              <Settings />
              Definições
            </button>
            {link.role === 'tv' && (
              <button className="text" onClick={() => setModal('cast')}>
                <CircleHelp />
                Como ligar à TV
              </button>
            )}
          </footer>
        )}
      </main>
      {modal && (
        <Modal
          title={
            modal === 'pair'
              ? 'Ligar comando'
              : modal === 'cast'
                ? 'Como transmitir para a TV'
                : 'Definições'
          }
          close={() => setModal(null)}
        >
          {modal === 'pair' ? (
            <Pair session={session} />
          ) : modal === 'cast' ? (
            <CastHelp session={session} />
          ) : (
            <div className="stack">
              <p>Os jogadores, as equipas, as fotos e os resultados ficam guardados neste navegador.</p>
              <button
                className="primary"
                onClick={() => {
                  if (confirm('Apagar jogadores, equipas, fotos, programa e resultados?')) {
                    send({ type: 'reset' })
                    setModal(null)
                  }
                }}
              >
                Reiniciar tudo
              </button>
            </div>
          )}
        </Modal>
      )}
      {s.replay && <Replay key={s.replay.at} session={session} />}
    </div>
  )
}
