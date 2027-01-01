# Jogos

Os jogos independentes do Thales (@consanans), fora do Corre. Os da web estão no ar em
[mougus.com.br](https://mougus.com.br); os em Godot são o caminho pras lojas de app.

| Jogo | Web | Godot | No ar |
|---|---|---|---|
| **Duvido**: desenha uma ladeira com o dedo, desce de carrinho de rolimã e manda o link. | `web/duvido` | `godot/duvido` | mougus.com.br/jogos/duvido |
| **Gambiarra**: monta a tralha da casa pra laranja cair no rádio, e cada batida vira beat. | `web/gambiarra` | `godot/gambiarra` | (ainda não) |
| **Nó**: twister de dedo pra 2 a 4 pessoas no mesmo celular. | `web/no` | (fica na web) | mougus.com.br/jogos/no |
| **Mão Leve**: macaco-prego solto em Londrina, em 3D visto de cima: escala prédio, voa de cipó, rouba do povo e guarda no oco do Arthur Thomas; 8 lugares e 15 missões do bando, das 16h às 19h, e um fliperama no Calçadão. | `web/mao-leve` | (ainda não) | (ainda não) |

## Godot

Os dois projetos são da **Godot 4.5.1** (a "Standard"). Pra abrir: na Godot, **Importar** e escolher o
`project.godot` da pasta do jogo; **F5** joga. Cada pasta tem o seu `README.md` com tudo: como exportar
pro navegador, Android e iPhone, e como rodar os testes.

- **Duvido:** a física e o código do link são os mesmos da versão web, conta por conta. Um desafio feito
  num abre no outro com o mesmo tempo. O teste (`godot/duvido/tests`) roda o JavaScript de
  `web/duvido/partes` e compara: 432 ok.
- **Gambiarra:** a física é a da Godot, afinada pra ficar no jeito da versão web (que usa o Matter.js).
  As 3 fases têm solução conferida por robô: 63 ok.

O que fica de fora do repositório: o cache da Godot (`.godot/`), os exportados (`build/`), os rascunhos
dos testes (`tmp/`) e as fotos dos testes (`screenshots/`). A Godot refaz o cache sozinha na primeira vez.

## Web

Cada jogo web é uma página só, sem nada pra instalar.

- `web/duvido`: o código em partes (`partes/`); `node monta.mjs` junta tudo no `duvido.html`. Testes no
  Playwright: `teste.cjs` e `teste2.cjs`.
- `web/gambiarra/gambiarra.html`: a página inteira (o Matter.js 0.19.0 vem do cdnjs).
- `web/no`: `no.html` e o teste `teste.cjs`.
- `web/mao-leve`: 3D com o three.js 0.170.0. O código em partes (`partes/`: base e texturas PBR feitas na hora,
  céu com dispersão e nuvens volumétricas, a cidade procedural com física, gente, partículas na GPU,
  pós-processamento, som, missões, otimização e jogo). `npm install` e `node monta.mjs` juntam tudo no
  `mao-leve.html`, com o three embutido pelo esbuild (tree shaking: entra 514 KB dos 675 KB do three; com
  `--cdn`, ou sem o esbuild, o three vem do jsdelivr). Câmeras: de cima (o padrão), atrás e 1ª pessoa.
  O gráfico: ruído procedural nas texturas (normal, bump e rugosidade), céu em HDR que vira a luz do ambiente,
  sombra macia, AO em tela, raios de sol volumétricos (o raio anda no mapa de sombra), bloom, profundidade de
  campo, color grade por hora do dia, reflexo planar no Igapó, luz atravessando folha, pelo e pele (SSS),
  luz assada no chão (o canto escuro do pé do prédio e a poça do poste) e luzes práticas nos postes mais
  perto. A conta: LOD das árvores e dos detalhes por trecho, occlusion culling da gente atrás de prédio,
  capim, flor e pétala instanciados em blocos de 40 m (uns 97 mil), trim sheet das fachadas, malhas
  quantizadas (6,0 MB viram 2,9 MB) e pools dos balões, números, redes e guardas. No Centro, a cena cai de
  316 pra 158 chamadas de desenho.
  Os carros (hatch, sedã e picape) são modelados no Blender por script: `blender/carros.py` (precisa do módulo
  `bpy`, `pip install bpy==5.3.1` num Python 3.13) gera o `partes/carros-dados.js` com as malhas compactadas;
  `python carros.py partes/carros-dados.js PASTA` também faz uma foto de cada no Cycles. Não edite o .js à mão.
  O macaco também: `blender/macaco.py` faz cada peça (tronco, cabeça, braço, antebraço, mão, coxa, canela, pé) de
  metaballs, com a origem na junta do esqueleto do jogo, e grava `partes/macaco-dados.js` com a malha e os pesos de
  cor de cada vértice (boné escuro, pelo claro, pele da cara, pele preta). O jogo mistura as cores de cada macaco do
  bando por esses pesos.
  O povo também: `blender/gente.py` (usa as mesmas ferramentas do macaco.py) faz tronco de homem, de mulher e de
  barrigudo, cabeça de cabelo curto e comprido, braço, antebraço, mão, coxa, canela e sapato, medidos pra 1,70 m, e
  grava `partes/gente-dados.js`. Cada pessoa escala pela altura e pinta pele, camisa, calça, cabelo e sapato. Teste no Playwright (`teste.cjs`, 88 ok, computador e celular;
  Na rua (`partes/rua.js`), pelo mesmo botão (E, ou o amarelo no celular): **empurrar gente** (cambaleia, cai sentada, levanta
  e aponta; derruba quem tá atrás; criança não) e **roubar carro** (o dono cai sentado, a guarda vem; W, S, A, D dirigem,
  Espaço é o freio de mão). O carro roubado sai do trilho do trânsito (`c.mao`), bate em parede e em carro, cai no lago, pifa
  de tanto apanhar e, largado longe da vista, volta pro dono (`devolve`). `teste-rua.cjs` confere tudo.
  As missões de carro (`partes/missoes-carro.js`) são cinco: racha com arcos na rua, pastéis que quebram na batida, a noiva
  atrasada, a picape amarela (vai inteira pro desmanche) e o boliche de cone. O GPS (`rota`) risca o caminho no mapinha.
  `teste-volante.cjs` tem um piloto automático que dirige as cinco até o fim, no meio do trânsito, e confere o tempo.
  No mapa grande, cada missão é um botão (e o ! do bando também clica): `partes/rota.js` traça o caminho pelas ruas, no mapa,
  no mapinha e em setas no chão, até quem dá a missão. `teste-rota.cjs` clica, segue a rota e confere a chegada.
  O **Fliperama do Calçadão** (`partes/fliperama.js` a loja e as máquinas, `partes/fliper-jogos.js` os jogos): quatro máquinas
  jogáveis na própria tela 3D (Simulador de Humano, Pombo Invasor, Jiboia no Cafezal e Quebra-Telha), com recorde e meta do
  dia (R$ 40 no esconderijo). Lá dentro o relógio do dia para. `teste-fliper.cjs`: um robô joga todas até bater a meta.
  Os materiais são PBR em todo o mapa: nove escaneados do Poly Haven (domínio público, CC0; `pbr/empacota.py` empacota os
  JPG em `partes/pbr-dados.js`) e `partes/materiais.js` cuida do resto (chão sem repetição, reboco por cima das paredes,
  vidro que espelha, tinta gasta, lataria com verniz e poeira). O `teste-pbr.cjs` passa por todo material da cena.
  Computador é WASD e mouse, sem nada de toque na tela: apertou tecla ou mexeu o mouse, ele sai do modo celular (`ligaMesa`);
  encostou o dedo, o direcional volta (`ligaToque`). `teste-teclado.cjs` confere, até quando o navegador diz que é celular.
  Ninguém passa por dentro de nada: `teste-dentro.cjs` mede, na cidade andando, quem entra em quem (copa em parede, carro
  em carro, gente em tronco, câmera em prédio, rabo no chão) e falha se voltar. Os carros guardam distância, dão a vez no
  cruzamento (`CARRO.cruz`) e fazem o retorno em arco; o povo desvia (`desviaPovo`); cada árvore confere o lugar dela
  no fim da montagem (`assentaArvores`); a câmera de cima sobe por cima do prédio que tá atrás do macaco.
  As árvores: `blender/arvore.py` faz crescer o esqueleto por colonização de espaço, junta o tronco e os galhos grossos
  num corpo só e fotografa cachos da flor do ipê, também modelada lá. Sai `partes/arvore-dados.js` com seis formas (duas de
  calçada, duas de parque, o flamboyant e o ipezão do Arthur Thomas). A copa são ramos soltos (cartões recortados
  pela foto, em cinza: a cor vem da instância); `RAMOS_N` em `cidade.js` diz quantos entram no desenho e na sombra.
  O céu (`ceu.js`): o ruído das nuvens é um cubo 3D de 64³ feito na placa de vídeo ao abrir; as nuvens somam vários
  quadros (acompanhando o giro da câmera), o mesmo céu com nuvem vira o mapa que vidro, lataria e lago refletem, e a
  sombra das nuvens entra na luz do sol de todo material (o `onBeforeCompile` do three passa por `sombraNuvem`). A
  sombra do sol tem dois mapas: o fino perto do macaco e o grosso da cidade (`sombraLonge` em `jogo.js`).
  Os rostos são de verdade: `blender/rosto.py` baixa a malha base do MakeHuman (CC0, makehumancommunity.org; as
  peças do MakeHuman são domínio público e ficam em `blender/mh-cache`, fora do git), corta a cabeça no pescoço e
  grava `partes/rosto-dados.js` com as deformações dele (gênero, idade, origem, nariz, boca, queixo, bochecha, olho,
  testa, sobrancelha, formato da cabeça) e o cabelo com volume (curto, crespo, comprido, preso, careca). No jogo,
  cada pessoa mistura essas deformações pelo nome dela (sempre o mesmo rosto pra mesma pessoa).
  `teste-toque.cjs`, 48 ok, o controle do celular deitado com dedo de verdade; `teste-giro.cjs`, 33 ok, o jogo
  que gira sozinho pelo sensor quando o celular deita e a página não gira, como no app do Claude): precisa do `playwright`.

As páginas do mougus.com.br são estas com o "← Mougus", o favicon e o título do site em volta.

## Regras da casa

- Nada de verde, em lugar nenhum.
- Som e música compostos ou sintetizados no próprio jogo. As letras usadas têm licença livre (OFL ou
  Apache 2.0) e a licença vai junto, em `assets/fonts`.
- Nada sai do aparelho de quem joga: recorde e configuração ficam guardados nele.
