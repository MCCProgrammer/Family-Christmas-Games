# Natal em Família

Jogos físicos para a noite de Natal. A televisão mostra os jogos, o cronómetro, as fotos e as classificações. Um telemóvel serve de comando. Os outros podem apoiar as equipas e enviar fotos e vídeos.

![Painel dos jogos de Natal](docs/screenshot.png)

## Preparar a sala

No computador, usa Node.js 22 ou posterior e npm. Os replays precisam do executável `ffmpeg` com libx264 e AAC disponível no PATH. No macOS podes instalá-lo com `brew install ffmpeg`.

```bash
npm ci
npm start
```

1. Abre [o painel](http://localhost:3000) no Chrome do computador. Mantém o terminal aberto. A sala funciona na rede local e os recursos da interface vêm incluídos na compilação.
2. Liga o computador, os telemóveis e a box à mesma rede privada. Evita redes de convidados com isolamento entre dispositivos. Se necessário, autoriza ligações locais ao Node na firewall.
3. No painel, escolhe **Ligar telemóvel → Comando** e lê o QR no telemóvel de quem organiza os jogos. O comando é uma aplicação web. Só as pessoas que vão conduzir os jogos devem receber este código.
4. Abre o ícone de transmissão e escolhe **Abrir ecrã da TV**. Se houver várias redes, escolhe o endereço Wi-Fi a que os telemóveis têm acesso. No [separador da TV](http://localhost:3000/?tv), usa o menu de transmissão do Chrome, seleciona a fonte **Separador** e escolhe a Xiaomi Box ou outro dispositivo Google Cast. Também podes arrastar o separador para uma TV ligada por HDMI e usar ecrã inteiro. Mantém o computador acordado durante os jogos.
5. No separador da TV, clica em **Ativar som** se o botão aparecer. Ouves uma amostra de quatro segundos. Depois de ligares a Xiaomi Box, usa **Música → Testar som na TV** no comando. Se o navegador ainda aguardar um clique, aparece um aviso no comando. No comando ou no painel, abre **Música** para escolher **Natal**, **Corrida** ou **Sem música**. O volume a zero também silencia a contagem e o pódio. A música é gerada localmente, acompanha o jogo e para durante a pausa ou o replay.
6. O QR visível no ecrã da TV dá acesso como convidado. Quem entra pode acompanhar resultados, apoiar equipas, enviar vídeos e alterar as fotos das equipas. Os controlos e o QR do comando ficam no painel original.

Se o som ou o vídeo não arrancar automaticamente, interage uma vez com o separador da TV e usa os controlos de reprodução. O Chrome pode pedir autorização do macOS para transmitir. Vê a [ajuda do Google Cast](https://support.google.com/chromecast/answer/3228332?hl=pt-PT).

## Comando e dashcams

Basta um comando. Os jogadores podem deixar os telemóveis de lado. No comando, escolhe um jogo, avança com **Próximo jogo**, pausa ou retoma o cronómetro e marca a chegada de cada equipa. **Câmaras** abre a realização sem interromper o duelo. Também existe um botão **Câmaras** no rodapé do painel do Mac.

### Primeira ligação de uma câmara

A transmissão WebRTC usa a rede local. Os navegadores dos telemóveis precisam de um contexto seguro para pedir acesso à câmara. O Mac trata disso na porta HTTPS 3443 por predefinição. O comando e os convidados continuam a usar o endereço HTTP habitual.

1. Abre o [painel no Mac](http://localhost:3000), escolhe **Ligar telemóvel → Dashcam** e expande a ajuda de HTTPS. Se estás a atualizar uma sala antiga, recarrega também o [separador da TV](http://localhost:3000/?tv) no Chrome. Usa apenas um separador de TV. O último aberto é que recebe as câmaras.
2. Com a configuração local, transfere **apenas** o certificado público [Natal.cer](http://localhost:3000/Natal.cer) do próprio Mac para cada telemóvel que vai filmar, por exemplo por AirDrop ou USB. O ficheiro também está em `certs-local/Natal.cer`. Não partilhes `server.key`, a pasta inteira ou o QR do comando.
3. Um certificado de raiz altera a confiança do dispositivo. Instala-o só se controlas o telemóvel e confirmaste a origem. No iPhone, instala o perfil recebido e ativa a confiança em **Definições → Geral → Informações → Definições de confiança de certificados**. Consulta o [guia da Apple](https://support.apple.com/pt-pt/102390). No Android, procura **Encriptação e credenciais → Instalar um certificado → Certificado de CA**. Os menus variam por fabricante. Vê o [guia de gestão de certificados do Google](https://support.google.com/pixelphone/answer/2844832?hl=pt). Remove o certificado após o evento. Se o navegador mostrar um aviso de segurança, interrompe e confirma o certificado e a rede.
4. Abre o separador de TV no Chrome e transmite esse separador para a box. No comando, entra em **Câmaras → Mostrar QR das câmaras na TV**. Cada telemóvel preparado lê o mesmo QR pelo Safari ou Chrome, dá um nome ao ângulo, escolhe a câmara e toca em **Iniciar direto**. O microfone é opcional. O QR normal da página inicial da TV é de convidado.
5. Posiciona os telemóveis na horizontal, ligados à corrente, com a página em primeiro plano. O navegador tenta manter o ecrã ligado. O modo de poupança de energia, o bloqueio ou mudar de aplicação podem interromper o vídeo. Desliga cada câmara no próprio aparelho ou com o × do comando.

O servidor precisa de OpenSSL para gerar o certificado local. A chave de assinatura da raiz é descartada após emitir o certificado do servidor, válido por 14 dias. A mudança de IP ou a proximidade da validade podem gerar um novo certificado no arranque. Nesse caso remove o anterior e transfere o novo. O projeto ignora `certs-local/` no Git. Em alternativa, define `CAMERA_CERT` e `CAMERA_KEY` com os caminhos de um certificado e chave que já sejam válidos para o IP escolhido. Não é feita instalação automática de certificados.

### Realização em direto

- **Mosaico** mostra até quatro ângulos identificados de CAM 01 a CAM 04. **Duelo** mostra as duas primeiras câmaras. Toca numa câmara para a ampliar ou em **Rodar** para alternar as câmaras ativas de 10 em 10 segundos. **Jogo** volta ao marcador. O vídeo continua a chegar ao Mac enquanto a câmara estiver ligada.
- **Rodar + marcador** mantém o ângulo principal à esquerda e as outras câmaras em miniatura. De 10 em 10 segundos muda o destaque. O painel da direita mostra os jogadores, o cronómetro e as chegadas ou os pontos. Podes usar de uma a quatro câmaras.
- O cronómetro e os resultados aparecem no direto durante o duelo. Usa o comando para marcar tempos, porque a transmissão para a box pode ter atraso. O direto fica sem som na televisão para evitar eco.
- Em **Foto de equipa**, escolhe uma equipa e uma câmara. Após a contagem decrescente de três segundos, a imagem aparece na equipa, na classificação e no pódio.
- O **Replay em câmara lenta no fim do duelo** fica ativo por predefinição em **Câmaras**. Nos jogos de tempo, ao tocares em **Terminou!** para a segunda equipa, a TV mostra os últimos cinco segundos disponíveis em mosaico a 0,5×, sem som. O comando permite saltar a preparação, mudar para **Normal · 1×** ou fechar o replay. No fim, regressas ao ecrã anterior e podes **Guardar resultados**. A pausa e os jogos de pontos não disparam esta repetição.
- Para o replay automático, mantém o separador da TV aberto com pelo menos uma dashcam em direto e o FFmpeg instalado no computador. Não é preciso ligar o microfone. Se nenhuma câmara tiver vídeo pronto, podes seguir o jogo. Em **Câmaras → Replays** podes rever cada ângulo em separado, com até 15 segundos.
- **Guardar últimos 15 s** guarda um excerto de cada ângulo disponível. O Chrome do Mac mantém gravações temporárias sobrepostas de até 32 segundos em memória, sem criar um vídeo contínuo da noite. No início, o excerto pode ser mais curto. Os ângulos são agrupados por hora de captura e podem ter pequenas diferenças de sincronização.
- Com pelo menos um microfone autorizado, ativa **Guardar picos de som**. O telemóvel deteta uma subida sobre o ruído ambiente e o Mac guarda os ângulos três segundos depois. Há um intervalo de 25 segundos entre deteções automáticas. Escolhe o ângulo e toca em **TV** ou **0,5×**. Cada ângulo ocupa um dos 12 lugares de replay. As fotos e os excertos guardados são partilhados com a sala.
- A rede deve permitir ligações diretas entre os dispositivos. Se a transmissão falhar, verifica a rede privada, as permissões e o separador da TV. Não há servidor externo de retransmissão. Cada telemóvel pede vídeo até cerca de 720p a 24 imagens por segundo, conforme o equipamento e a rede.

## Jogar

- **Sem equipas:** adiciona as pessoas em **Família** e escolhe um jogo. Enquanto não criares equipas, cada pessoa joga por si e tem os seus próprios pontos. Em cada jogo, toca em quem entra, escolhe 2, 3, 4 ou **Todos**, ou usa **Sortear quem joga**. Entram todos ao mesmo tempo e só quem participa ganha pontos. Para passar a equipas, termina o jogo atual e cria ou sorteia equipas. Os pontos individuais são apagados, depois de confirmares.
- Em **Família**, indica o nome e escolhe **Foto do jogador** ou um ícone. Para quem já está inscrito, toca na câmara ao lado do nome. **Usar ícone** retira a foto. Para corrigir um nome, toca nele, escreve e carrega em Enter. A foto, a equipa, os pontos e o histórico mantêm-se. Em **Equipas**, cria as equipas e escolhe os jogadores ou usa **Sortear equipas**. O sorteio cria duas equipas se ainda não existirem. Também podes jogar só com nomes de equipa.
- Em **Equipas → Foto da equipa**, escolhe a fotografia de grupo. Também podes tirá-la pelo comando em **Câmaras → Foto de equipa**. No **Pódio final**, a foto da equipa vencedora aparece em destaque com os nomes dos jogadores. Sem foto de grupo, aparecem os retratos ou os ícones. Em caso de empate, as equipas em primeiro lugar partilham o destaque.
- Em **Jogos**, escolhe uma das nove sugestões ou cria um desafio. O jogo propõe duas equipas e prepara o confronto seguinte ao guardares o resultado. Para trocar, desmarca uma equipa e escolhe outra. **Voltar ao automático** recupera a sugestão.
- Antes da primeira partida escolhe **Equipa inteira**, **Um de cada vez** ou **Dois de cada vez**. Para os dois últimos modos, começa por distribuir os jogadores em **Equipas**. Em cada duelo aparecem os nomes de quem joga por cada equipa. Os jogadores com menos participações têm prioridade. Se faltar um adversário, quem já participou volta a jogar por turnos. Sem membros inscritos, a equipa joga como grupo.
- **Sortear quem joga** escolhe à sorte antes de a partida começar e mostra os nomes na TV. Com três ou mais equipas, sorteia também as duas que se defrontam. Primeiro entra quem ainda não jogou o jogo atual e, entre esses, quem tem menos duelos guardados em toda a noite. O acaso decide os empates. **Sortear de novo** repete o sorteio. Com duas equipas inteiras não há nada para sortear.
- Toca em **Iniciar cronómetro** ou **Marcar pontos**. A partida começa no **Já!**, após três segundos. Podes desmarcar **Contagem 3, 2, 1** antes da partida. Nos jogos de tempo, marca **Terminou!** por equipa. **Pausa → Retomar** continua com o tempo acumulado. **Recomeçar do zero** apaga as chegadas do duelo atual. Nos jogos de pontos, usa + e − ou escreve o resultado.
- Usa **Guardar resultados** para avançar para o par seguinte. Repete até aparecer **Todos já jogaram!**. Ao atribuir pontos, conta o melhor resultado de cada equipa. Para N equipas participantes, o primeiro lugar recebe N+1, o segundo N−1 e os restantes menos um ponto por lugar. Os empates recebem a mesma classificação e pontuação.
- Para manter a surpresa no último jogo, usa **Atribuir e abrir pódio**. Também podes anunciar o **Pódio final** em **Classificação**. A cerimónia é automática: primeiro quem ficou do quarto lugar para baixo, depois o terceiro, com rufos de tambor e palmas. O segundo e o primeiro lugares são revelados ao mesmo tempo, após um duelo de suspense entre os finalistas, para ninguém adivinhar quem venceu. Segue-se o destaque do vencedor, uma fanfarra, confetes, trinta segundos de fogo de artifício sincronizado com o som e uma canção de Natal que continua até saíres. **Revelar próximo** permite antecipar cada momento. Os empates são apresentados em conjunto. Usa **Repetir pódio** para voltar a mostrar a cerimónia sem alterar os resultados. A preferência de movimento reduzido desativa os efeitos visuais. Para recomeçar, usa **Definições → Reiniciar tudo** no painel do computador.

## Fotos e replays

Pede autorização antes de gravar. As fotos são reduzidas no navegador e partilhadas na sala. No telemóvel, abre **Momentos** para gravar com a aplicação de câmara do sistema ou enviar um vídeo da galeria. A câmara nativa pode interromper temporariamente o navegador, por isso é útil usar um telemóvel separado para filmar.

No computador, em **Momentos**, a webcam grava até dois minutos após autorização. A gravação continua ao mudar de vista no painel. Usa **Parar e analisar** para terminar antes. A câmara requer uma ação local. O comando não ativa câmaras de outros dispositivos.

Os vídeos com áudio podem ter até 5 minutos e 150 MB (MOV, MP4 ou WebM). O servidor mede o nível RMS em janelas de 200 ms e recorta até 8 segundos em torno do pico. O valor em dBFS depende do ganho do microfone e do processamento de cada dispositivo. Não mede a pressão sonora da sala. No comando, usa **Replay na TV** ou **Câmara lenta · 0,5×** para mostrar o excerto escolhido.

## Dados e limites

- O painel, o comando e os convidados usam HTTP e WebSocket sem cifragem. As dashcams usam HTTPS, WSS e WebRTC. Usa uma rede doméstica de confiança e não exponhas as portas 3000 e 3443 na Internet. Os códigos mudam quando reinicias o servidor. Encerra-o com Ctrl+C.
- O computador guarda jogadores, equipas, fotos, jogos, duelos e histórico no armazenamento local do navegador. Abre sempre o mesmo endereço e perfil. Os dados guardados na versão anterior em localhost são reutilizados. O GitHub Pages tem armazenamento separado.
- O servidor mantém o estado em memória enquanto está ligado. Os vídeos originais são temporários e eliminados após a análise. Os últimos 12 excertos ficam em memória e podem ser vistos por todos os convidados. São apagados ao terminar o processo, reiniciar a sala ou apagar cada replay.
- A versão estática do GitHub Pages e o servidor Vite permitem jogar num só dispositivo. A sala sincronizada, o ecrã de transmissão e o processamento de vídeo precisam de `npm start`.

## Desenvolvimento

```bash
npm run dev
npm run check
npm test
npm run build
npm run e2e
```

Para correres grupos de testes em paralelo, faz `npm run build` e dá uma porta a cada um, por exemplo `PORT=4401 npx playwright test cameras`. Os testes de integração usam Chrome instalado, OpenSSL, FFmpeg e um servidor temporário nas portas 3417 e 3860. Exercitam o painel, o ecrã 16:9, o comando e o convidado com vídeo sintético e dispositivos de gravação simulados. A publicação estática continua configurada para a branch master.
