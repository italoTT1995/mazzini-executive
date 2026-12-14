# Mazzini Executive — Site Institucional (One-Page)

Site oficial da **Mazzini Executive** — transporte particular e táxi executivo em Belo Horizonte/MG.

## Características

- **Padrão visual:** Editorial clean de base off-white (`#F5F1E8`), vinho (`#3B0D17`) como assinatura e detalhes em dourado champagne — conforme a identidade visual da marca e as diretrizes do briefing.
- **Tipografia:** Editor's Note Thin (títulos) + Editor's Note Italic (destaques) + Satoshi Variable (textos), todas servidas localmente.
- **Estrutura:** 10 seções conforme briefing — hero, diferenciais, história (Tiago Mazzini, desde 2015), 8 serviços, acesso MOVE, frota, serviço de bordo, avaliações, formulário de orçamento e FAQ.
- **Conversão:** Formulário de 10 campos que monta a solicitação e abre o WhatsApp (`wa.me/5531983685018`) com as informações organizadas.
- **Responsividade:** Mobile-first (375px validado) + desktop, com imagens `srcset`/WebP e lazy-loading.

## Estrutura de arquivos

```text
mazzini-executive-site/
├── index.html          # Estrutura semântica das 10 seções
├── styles.css          # Design system (paleta, tipografia, componentes, responsivo)
├── script.js           # Menu, scroll-spy, reveal, FAQ e formulário → WhatsApp
├── server.js           # Servidor local (site + API do painel, sem dependências)
├── painel.html         # Painel de solicitações (área restrita, /painel)
├── painel.css          # Estilos do painel
├── painel.js           # Login, lista, status, notas e senha
├── wrangler.jsonc      # Configuração do Cloudflare Pages
├── README.md
└── assets/
    ├── fonts/          # Editor's Note (thin/italic) + Satoshi Variable
    ├── img/            # Fotos processadas (jpg + webp, múltiplas larguras)
    └── svg/            # Logos (principal, secundário, circular × cores)
```

## Painel de solicitações (modo local)

```powershell
node server.js
# Site:   http://localhost:8090
# Painel: http://localhost:8090/painel   (senha inicial: mazzini2026)
```

- O formulário do site envia a solicitação para a API **e** abre o WhatsApp como antes.
- O painel mostra as solicitações com status (novo/contatado/atendido/cancelado), nota interna, busca, filtros e botão de resposta no WhatsApp.
- Dados ficam em `data/solicitacoes.json` (ignorado pelo git); senha em `painel-config.json` (também ignorado) — troque em "Alterar senha".
- A sessão dura 30 dias; a API tem limite de tentativas por IP.
- Para publicar o site no Cloudflare, exclua `painel.*`, `server.js` e `data/` do deploy (ou use um diretório de build separado).

## Publicação (Cloudflare Pages)

```powershell
npx wrangler pages deploy "." --project-name mazzini-executive --branch main
```

## Pendências de conteúdo

- **Avaliações:** slots reservados para depoimentos REAIS (briefing proíbe elogios inventados).
- **Serviço de bordo:** fotos reais do kit, quando disponíveis.
