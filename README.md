# Mazzini Executive — Site Institucional (One-Page)

Site oficial da **Mazzini Executive** — transporte particular e táxi executivo em Belo Horizonte/MG.

## Características

- **Padrão visual:** Editorial clean de base off-white (`#F5F1E8`), vinho (`#3B0D17`) como assinatura e detalhes em dourado champagne — conforme a identidade visual da marca e as diretrizes do briefing.
- **Tipografia:** Tiffany Laurence (títulos) + Glamour (destaques em script) + Satoshi (textos), todas servidas localmente.
- **Estrutura:** 10 seções conforme briefing — hero, diferenciais, história (Tiago Mazzini, desde 2015), 8 serviços, acesso MOVE, frota, serviço de bordo, avaliações, formulário de orçamento e FAQ.
- **Conversão:** Formulário de 10 campos que monta a solicitação e abre o WhatsApp (`wa.me/5531983685018`) com as informações organizadas.
- **Responsividade:** Mobile-first (375px validado) + desktop, com imagens `srcset`/WebP e lazy-loading.

## Estrutura de arquivos

```text
mazzini-executive-site/
├── index.html          # Estrutura semântica das 10 seções
├── styles.css          # Design system (paleta, tipografia, componentes, responsivo)
├── script.js           # Menu, scroll-spy, reveal, FAQ e formulário → WhatsApp
├── wrangler.jsonc      # Configuração do Cloudflare Pages
├── README.md
└── assets/
    ├── fonts/          # Tiffany Laurence, Glamour, Satoshi (400/500/700)
    ├── img/            # Fotos processadas (jpg + webp, múltiplas larguras)
    └── svg/            # Logos (principal, secundário, circular × cores)
```

## Publicação (Cloudflare Pages)

```powershell
npx wrangler pages deploy "." --project-name mazzini-executive --branch main
```

## Pendências de conteúdo

- **Avaliações:** slots reservados para depoimentos REAIS (briefing proíbe elogios inventados).
- **Serviço de bordo:** fotos reais do kit, quando disponíveis.
