# Offer Hub — painel público

Painel estático, público e somente leitura com agregados sanitizados da operação do Offer Hub.

## Dados exibidos

- saúde geral e horário da última atualização;
- modos Luly e Loot;
- contagem de ofertas por loja e fonte;
- estados `HEALTHY`, `STALE` e `PROBE_ONLY`;
- afiliados somente como `configured`, `pending` ou `not_configured`;
- latência agregada p50/p95;
- entregas confirmadas e duplicidades bloqueadas.

O contrato não aceita tokens, códigos de afiliado, URLs, IPs, nomes de sessão, caminhos, recibos detalhados ou dados pessoais.

## Desenvolvimento

Requer Node.js 20 ou superior, sem dependências externas.

```bash
npm test
npm run validate
python3 -m http.server 8080
```

Abra `http://localhost:8080`.

## Publicação

O workflow `.github/workflows/pages.yml` valida e publica o site no GitHub Pages a cada push em `main`. Atualizações operacionais chegam por `repository_dispatch`, são validadas e entram apenas no artefato público.

Consulte [a configuração da atualização segura](docs/ATUALIZACAO_SEGURA.md) para instalar o exportador no VPS sem abrir portas ou armazenar credenciais no código.
