# Natal em Família

Jogos físicos para a noite de Natal. A televisão mostra os jogos, o cronómetro, as fotos e as classificações. Um telemóvel serve de comando.

## Preparar a sala

No computador, usa Node.js 22 ou posterior e npm. Os replays precisam do executável `ffmpeg` com libx264 e AAC disponível no PATH. No macOS podes instalá-lo com `brew install ffmpeg`.

```bash
npm ci
npm start
```

1. Abre [o painel](http://localhost:3000) no Chrome do computador. Mantém o terminal aberto. A sala funciona na rede local e os recursos da interface vêm incluídos na compilação.
2. Liga o computador, os telemóveis e a box à mesma rede privada. Evita redes de convidados com isolamento entre dispositivos. Se necessário, autoriza ligações locais ao Node na firewall.
3. No painel, escolhe **Ligar comando** e lê o QR no telemóvel de quem organiza os jogos. O comando é uma aplicação web. Só as pessoas que vão conduzir os jogos devem receber este código.
4. Abre o ícone de transmissão e escolhe **Abrir ecrã da TV**. Se houver várias redes, escolhe o endereço Wi-Fi a que os telemóveis têm acesso. No [separador da TV](http://localhost:3000/?tv), usa o menu de transmissão do Chrome, seleciona a fonte **Separador** e escolhe a Xiaomi Box ou outro dispositivo Google Cast. Também podes arrastar o separador para uma TV ligada por HDMI e usar ecrã inteiro. Mantém o computador acordado durante os jogos.
5. No separador da TV, clica em **Ativar som** se o botão aparecer. Ouves uma amostra de quatro segundos. Depois de ligares a Xiaomi Box, usa **Música → Testar som na TV** no comando. Se o navegador ainda aguardar um clique, aparece um aviso no comando. No comando ou no painel, abre **Música** para escolher **Natal**, **Corrida** ou **Sem música**. O volume a zero também silencia a contagem e o pódio. A música é gerada localmente, acompanha o jogo e para durante a pausa ou o replay.
6. O ecrã da TV só mostra os jogos. O QR do comando fica no painel do computador.

Se o som ou o vídeo não arrancar automaticamente, interage uma vez com o separador da TV e usa os controlos de reprodução. O Chrome pode pedir autorização do macOS para transmitir. Vê a [ajuda do Google Cast](https://support.google.com/chromecast/answer/3228332?hl=pt-PT).

## Comando

Basta um comando. Os jogadores podem deixar os telemóveis de lado. Em **Ligar comando**, lê o QR com o telemóvel de quem conduz os jogos. É o único código desta versão. No comando inicias as partidas, marcas os tempos e os pontos, pausas o cronómetro e abres o pódio.

## Jogar

Esta é a versão simples. Os seis jogos já estão definidos e a aplicação faz o programa da noite.

1. Em **Família**, adiciona as pessoas. Sem equipas, cada pessoa joga por si. Para jogar em grupo, cria as equipas em **Equipas** ou usa **Sortear equipas**. Só joga quem tiver equipa. Passar de individual a equipas apaga os pontos individuais, depois de confirmares.
2. Em **Jogos**, estão todos escolhidos: Bola de Natal no copo, Apanhar as bolinhas de neve, Soprar os laços, Flip tac toe, Espátulas de olhos vendados e Embrulho a dois. Toca num jogo para o tirar. O ecrã mostra quantas partidas vão ser e quantas vezes joga cada pessoa.
3. Toca em **Sortear e começar**. A partir daí, cada resultado guardado dá logo os pontos e mostra a partida seguinte.

### Como é feito o programa

- Cada pessoa joga cada jogo uma vez. Os jogos vão rodando, os adversários mudam e evita-se que alguém jogue duas partidas seguidas.
- Com um número ímpar de pessoas, algumas partidas são a três. Se as equipas tiverem tamanhos diferentes e não houver outra forma, quem jogou menos repete.
- Em equipas, só se defrontam pessoas de equipas diferentes.
- O **Embrulho a dois** é sempre entre dois pares. Se as pessoas não derem para pares certos, alguém repete o embrulho e fica de fora de outro jogo, para todos jogarem o mesmo número de vezes. Cada par junta pessoas de equipas diferentes. Os dois ganham os mesmos pontos, cada um para a sua equipa. Precisa de quatro pessoas. Com menos, ou se não der para formar dois pares mistos, fica de fora.
- Quem chegar ou sair a meio altera só as partidas por jogar.
- **Deixar para depois** passa a partida para o fim. Em **Jogos**, toca numa partida para a jogar já. **Refazer programa** permite mudar os jogos e sortear tudo de novo, sem perder os pontos.

### Pontos e final

- A vitória vale 3 pontos e o último lugar vale 1. Com três lados, o segundo recebe 2. Resultados iguais valem os mesmos pontos.
- Enganaste-te? **Anular** retira os pontos da última partida e volta a colocá-la no início.
- Quando todos tiverem jogado, escolhe **Abrir pódio final** ou **Mais uma volta**, que soma aos pontos que já existem.
- Nos jogos de tempo, marca **Terminou!** para cada lado. **Pausa → Retomar** continua com o tempo acumulado. Nos outros, usa + e − ou escreve o resultado. **Contagem 3, 2, 1** pode ser desligada.
- O pódio é automático, com suspense, fogo de artifício e música. **Revelar próximo** antecipa cada momento e **Repetir pódio** volta a mostrá-lo.
- Para corrigir um nome, toca nele em **Família**, escreve e carrega em Enter. Os pontos e o programa mantêm-se. As fotos são opcionais.
- Para recomeçar, usa **Definições → Reiniciar tudo** no painel do computador.

## Fotos e replays

Pede autorização antes de gravar. As fotos são reduzidas no navegador e partilhadas na sala. No telemóvel, abre **Momentos** para gravar com a aplicação de câmara do sistema ou enviar um vídeo da galeria. A câmara nativa pode interromper temporariamente o navegador, por isso é útil usar um telemóvel separado para filmar.

No computador, em **Momentos**, a webcam grava até dois minutos após autorização. A gravação continua ao mudar de vista no painel. Usa **Parar e analisar** para terminar antes. A câmara requer uma ação local. O comando não ativa câmaras de outros dispositivos.

Os vídeos com áudio podem ter até 5 minutos e 150 MB (MOV, MP4 ou WebM). O servidor mede o nível RMS em janelas de 200 ms e recorta até 8 segundos em torno do pico. O valor em dBFS depende do ganho do microfone e do processamento de cada dispositivo. Não mede a pressão sonora da sala. No comando, usa **Replay na TV** ou **Câmara lenta · 0,5×** para mostrar o excerto escolhido.

## Dados e limites

- O painel e o comando usam HTTP e WebSocket sem cifragem. Usa uma rede doméstica de confiança e não exponhas a porta 3000 na Internet. Os códigos mudam quando reinicias o servidor. Encerra-o com Ctrl+C.
- O computador guarda jogadores, equipas, fotos, programa e histórico no armazenamento local do navegador. Abre sempre o mesmo endereço e perfil. Na primeira utilização, esta versão copia as pessoas e as equipas guardadas pela versão completa, com zero pontos. Os dados da versão completa não são alterados. O GitHub Pages tem armazenamento separado.
- O servidor mantém o estado em memória enquanto está ligado. Os vídeos originais são temporários e eliminados após a análise. Os últimos 12 excertos ficam em memória e podem ser vistos no comando. São apagados ao terminar o processo, reiniciar a sala ou apagar cada replay.
- A versão estática do GitHub Pages e o servidor Vite permitem jogar num só dispositivo. A sala sincronizada, o ecrã de transmissão e o processamento de vídeo precisam de `npm start`.

## Desenvolvimento

```bash
npm run dev
npm run check
npm test
npm run build
npm run e2e
```

Para correres grupos de testes em paralelo, faz `npm run build` e dá uma porta a cada um, por exemplo `PORT=4401 npx playwright test -g equipas`. Os testes de integração usam Chrome instalado, FFmpeg e um servidor temporário na porta 3417. Exercitam o painel, o ecrã 16:9 e o comando com vídeo sintético e dispositivos de gravação simulados. A publicação estática continua configurada para a branch master.
