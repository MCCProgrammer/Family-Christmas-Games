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
  Play,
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
import { isSolo } from './game'
import MemberManager from './components/MemberManager'
import TeamManager, { ShuffleButton } from './components/TeamManager'
import GameManager, { GameGrid } from './components/GameManager'
import Soundtrack, { SoundControls } from './components/Soundtrack'
import PlayGame, { Countdown } from './components/PlayGame'
import Scoreboard from './components/Scoreboard'
import Podium from './components/Podium'
import Winter from './components/Winter'
import { Guest, Media, Replay } from './components/Media'
import { Heading, Modal, type Props } from './components/Common'
import Screen, { CastHelp } from './components/Screen'
import Dashcam from './components/Dashcam'
import Live from './components/Live'
import { CameraButton, Remote, RemoteHome } from './components/Director'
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
              {s.games.length} {s.games.length === 1 ? 'jogo' : 'jogos'}
            </span>
          </div>
          <div className="line hero-actions">
            <button
              className="primary"
              onClick={() => send({ type: 'view', view: s.round ? 'play' : 'games' })}
            >
              <Play fill="currentColor" />
              {s.round ? 'Continuar jogo' : 'Começar a jogar'}
            </button>
            <ShuffleButton s={s} send={send} />
          </div>
        </div>
      </section>
      <Heading title="Jogos da noite">
        <button className="text" onClick={() => send({ type: 'view', view: 'games' })}>
          Ver todos <ArrowRight />
        </button>
      </Heading>
      {!s.games.length && (
        <button className="soft" onClick={() => send({ type: 'view', view: 'games' })}>
          Adicionar jogos
        </button>
      )}
      <GameGrid s={s} send={send} home />
    </>
  )
}
function Pair({ session }: { session: Session }) {
  const { link, connected } = session
  const [mode, setMode] = useState<'guest' | 'control' | 'camera'>('control')
  const [address, setAddress] = useState(link.addresses?.[0])
  if (!link.tokens)
    return (
      <div className="stack">
        <p>Para ligar os telemóveis, inicia a sala na pasta do projeto no computador da TV.</p>
        <code>npm start</code>
        <p>Abre http://localhost:3000 e escolhe «Ligar telemóvel».</p>
      </div>
    )
  if (!address) return <p>Liga o computador à rede Wi-Fi e volta a iniciar a sala.</p>
  const url =
    mode === 'camera'
      ? 'https://' + address + ':' + link.cameraPort + '/#entrar=' + link.tokens.camera
      : 'http://' + address + ':' + link.port + '/#entrar=' + link.tokens[mode]
  return (
    <div className="stack pair">
      <div className="line wrap">
        <button className="pill" aria-pressed={mode === 'control'} onClick={() => setMode('control')}>
          Comando
        </button>
        <button className="pill" aria-pressed={mode === 'camera'} onClick={() => setMode('camera')}>
          Dashcam
        </button>
        <button className="pill" aria-pressed={mode === 'guest'} onClick={() => setMode('guest')}>
          Convidado
        </button>
      </div>
      <p>
        {mode === 'camera'
          ? 'Lê o mesmo código em até quatro telemóveis e toca em «Iniciar direto».'
          : mode === 'guest'
            ? 'Apoia uma equipa e envia fotos ou vídeos.'
            : 'Este código permite controlar a TV e alterar os resultados. Mostra-o só a quem vai conduzir os jogos.'}
      </p>
      {mode === 'camera' && !link.cameraPort ? (
        <p>HTTPS indisponível. Verifica o OpenSSL e reinicia a sala.</p>
      ) : (
        <>
          {mode === 'camera' && link.localCert && (
            <details>
              <summary>Preparar o HTTPS na primeira utilização</summary>
              <p>
                Transfere apenas o ficheiro certs-local/Natal.cer diretamente deste Mac para o telemóvel.
                Instala-o apenas num dispositivo teu. Remove-o depois do evento. Consulta o guia no
                projeto.
              </p>
              <a className="btn soft" download="Natal.cer" href="/Natal.cer">
                Guardar Natal.cer no Mac
              </a>
            </details>
          )}
          <QRCodeSVG value={url} size={230} level="M" marginSize={3} />
          <b>Lê o QR com a câmara do telemóvel.</b>
          <small>
            Usa a mesma rede Wi-Fi privada. Ligação local {mode === 'camera' ? 'HTTPS' : 'HTTP'}.
          </small>
        </>
      )}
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
function Cheer({ session }: { session: Session }) {
  const { room: s, offset } = session
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!s.cheer) return
    const left = s.cheer.at + 2200 - Date.now() - offset
    setShow(left > 0)
    const timeout = setTimeout(() => setShow(false), left)
    return () => clearTimeout(timeout)
  }, [s.cheer?.at, offset])
  const team = s.teams.find((t) => t.id === s.cheer?.team)
  return show && team ? (
    <div role="status" className="cheer">
      👏 Força, {team.name}!
    </div>
  ) : null
}
export default function App() {
  const session = useRoom()
  const { room: s, send, status, warning, link, connected, offset } = session
  const [modal, setModal] = useState<'pair' | 'settings' | 'cast' | null>(null)
  const [full, setFull] = useState(false)
  const guest = link.role === 'guest'
  const mobile = guest || link.role === 'control'
  const go = (view: View) => send({ type: 'view', view })
  const props = { s, send }
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  useEffect(() => {
    if (!guest) window.scrollTo(0, 0)
  }, [s.view, !!s.round?.duel, guest])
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
  if (link.role === 'camera') return <Dashcam session={session} />
  if (link.role === 'tv' && new URLSearchParams(location.search).has('tv'))
    return (
      <>
        {session.receiver && <Soundtrack session={session} tv />}
        {s.view === 'play' && <Countdown at={s.round?.duel?.goAt} offset={offset} />}
        <Live session={session} />
        {(s.view === 'podium' ||
          !session.receiver ||
          (!session.studio.shot && session.studio.layout === 'off')) && <Screen session={session} />}
        {s.view !== 'podium' && session.studio.preparing && (
          <div role="status" className="preparing">
            A preparar o replay…
          </div>
        )}
        {s.view !== 'podium' && s.replay && <Replay key={s.replay.at} session={session} />}
        {s.view !== 'podium' && <Cheer session={session} />}
      </>
    )
  const content = () => {
    if (guest) return <Guest session={session} />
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
        if (s.round) return <PlayGame {...props} offset={offset} />
      case 'games':
        return <GameManager {...props} />
      case 'media':
        return null
    }
  }
  return (
    <div className={guest ? 'guest' : ''}>
      {!mobile && !session.screen && <Soundtrack session={session} tv={false} />}
      {s.view === 'play' && <Countdown at={s.round?.duel?.goAt} offset={offset} />}
      <header>
        <div className="bar">
          <button className="brand" onClick={() => !guest && go('home')}>
            <span>
              <Snowflake />
            </span>
            Natal em Família
          </button>
          {!guest && (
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
          )}
          <div className="line tools">
            {!mobile ? (
              <button className="connect" title="Ligar telemóvel" onClick={() => setModal('pair')}>
                <Smartphone />
                <span>{connected ? 'Ligados (' + connected + ')' : 'Ligar telemóvel'}</span>
              </button>
            ) : (
              <span className="line">
                <Check />
                {guest ? 'Convidado' : 'Comando'}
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
        {link.role === 'control' && s.view !== 'podium' && <Remote session={session} />}
        {!guest && ['home', 'play', 'podium', 'scoreboard'].includes(s.view) && (
          <SoundControls session={session} />
        )}
        {warning && <p role="alert">{warning}</p>}
        {!guest &&
          s.round &&
          s.view !== 'play' &&
          s.view !== 'home' &&
          s.view !== 'games' &&
          s.view !== 'teams' && (
            <button className="soft resume" onClick={() => go('play')}>
              Voltar ao jogo <ArrowRight />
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
            {link.role === 'tv' && <CameraButton session={session} />}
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
              ? 'Ligar telemóvel'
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
                  if (
                    confirm(
                      'Apagar jogadores, equipas, fotos, jogos e resultados e repor os jogos de origem?',
                    )
                  ) {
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
      {session.studio.preparing && !guest && (
        <div role="status" className="preparing line">
          A preparar o replay…
          <button className="soft" onClick={() => send({ type: 'closeReplay' })}>
            Saltar
          </button>
        </div>
      )}
      {s.replay && !guest && <Replay key={s.replay.at} session={session} />}
      <Cheer session={session} />
    </div>
  )
}
