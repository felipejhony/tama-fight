# tama-fight · Arena Pet

3 celulares • 1 servidor local • partidas de 5 minutos.

Versão **provisória** do servidor (Node.js + Socket.IO + TypeScript).

## Rodar

```bash
npm install
npm start                 # porta 3000, tempo normal, precisa de 3 jogadores
npm run dev               # igual, recarregando ao salvar
npm run simulate          # partida completa com 3 bots, tempo 30x mais rápido
```

Variáveis de ambiente: `PORT` (3000), `TIME_SCALE` (1 = normal, 10 = 10x mais rápido),
`MIN_PLAYERS` (3; use 1 para testar sozinho).

Ao subir, o servidor mostra os endereços na rede local (`http://192.168.x.x:3000`).
Abra esse endereço no celular para usar o **cliente de debug** (`public/debug.html`).
Tudo que está em `public/` é servido pela rede: a galeria da arte fica em `http://IP:3000/arte/`.
`GET /health` devolve o estado atual em JSON.

Exemplo para testar sozinho e rápido (PowerShell):

```powershell
$env:MIN_PLAYERS=1; $env:TIME_SCALE=10; npm start
```

## Jogar com o app do celular (amigo 1)

```bash
npm start                    # terminal 1: servidor (porta 3000)
cd client && npm install && npm run dev   # terminal 2: app Svelte (porta 5173)
```

Nos celulares, abra `http://IP-DO-PC:5173`. O app conecta sozinho no servidor do mesmo IP, porta 3000
(`client/src/lib/remote.ts` traduz o contrato do servidor para o do app).

- `?server=192.168.0.10:3000` usa outro endereço de servidor.
- `?mock` (e `?mock&fast`) volta para o servidor falso com bots, sem rede.

## Partida

| Fase    | Duração | O que acontece |
|---------|---------|----------------|
| lobby   | —       | Entram até 3 jogadores (apelido + pronto). Começa quando todos estão prontos. |
| egg     | 15 s    | Ovo chocando. Sem ações. |
| baby    | 2 min   | Filhote: atributos caem; alimentar / descansar / brincar. |
| adult   | 2 min   | Adulto: atributos caem mais rápido. |
| arena   | 30 s    | Resultado já calculado (`state.result`) para a arte animar a luta. |
| podium  | 15 s    | Pódio. Depois volta ao lobby com placar zerado (revanche). |

Vence o pet com a **maior média de saciedade, energia e alegria durante a criação**
(amostrada a cada segundo em baby + adult). Empate (1 casa decimal) = vitória dividida.
Todos os celulares recebem o mesmo `result` do servidor.

Os números (efeito das ações, queda por segundo, cooldown) ficam em
[`src/server/rules.ts`](src/server/rules.ts) para ajustar a dificuldade.

## Protocolo (para o amigo 1)

Todos os tipos estão em [`src/shared/protocol.ts`](src/shared/protocol.ts) — copie ou importe no app Svelte.

Cliente → servidor:

| Evento     | Dados                         | Resposta (ack) |
|------------|-------------------------------|----------------|
| `join`     | `{ nickname, playerId? }`     | `{ ok, playerId, color }` ou `{ ok: false, error }` |
| `setReady` | `true` / `false`              | — |
| `action`   | `'feed' \| 'rest' \| 'play'`  | `{ ok, stats }` ou `{ ok: false, error, retryInMs? }` |

Servidor → cliente:

| Evento     | Dados |
|------------|-------|
| `state`    | `GameState` completo (a cada segundo e a cada mudança) |
| `reaction` | `{ playerId, action, reaction }` no instante da ação |

- Guarde o `playerId` (ex.: `localStorage`) e mande de novo no `join` para reconectar no meio da partida.
- Relógio: `phaseEndsAt - serverNow` = tempo restante da fase (evita diferença de relógio entre aparelhos).
- `player.reaction` diz qual animação mostrar: `idle`, `eating`, `sleeping`, `playing`, `hungry`, `tired`, `sad`, `happy`.
- Cores dos pets: `purple`, `green`, `orange` (na ordem de entrada).

```ts
import { io } from 'socket.io-client';
const socket = io('http://192.168.0.10:3000');
socket.emit('join', { nickname: 'Ana' }, (res) => console.log(res));
socket.on('state', (s) => { /* atualizar telas */ });
socket.emit('setReady', true);
socket.emit('action', 'feed', (res) => console.log(res));
```

## Pendências (versão provisória)

- Sem persistência nem placar acumulado entre partidas.
- Sem autenticação: qualquer um na rede pode entrar.
- Valores de dificuldade a ajustar no dia 05.

## Arte (amigo 2) · `public/arte/`

Pets em SVG + animações CSS, sem dependências. Abra `public/arte/demo.html` no navegador (funciona via `file://`).

```js
// arte.css + arte.js (script clássico → window.ArenaArte)
const pet = ArenaArte.mount(el, { color: player.color, stage: 'egg' });
pet.set({ stage: ArenaArte.stageForPhase(state.phase) });   // evolução animada
pet.set({ reaction: player.reaction });                     // idle|eating|sleeping|playing|hungry|tired|sad|happy
ArenaArte.arena(el, state.result, { durationMs: 30000 / state.timeScale });
ArenaArte.podium(el, state.result);
```

Estágios: `egg`, `baby`, `adult`. Arena e pódio usam só `state.result` (mesmo resultado nos 3 celulares).
No Svelte, importe os dois arquivos em `onMount` ou envolva `mount` num componente.
