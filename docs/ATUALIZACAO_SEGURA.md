# Atualização segura do painel

O painel recebe somente o contrato definido em `schema/status.schema.json`. A validação bloqueia campos extras e padrões sensíveis antes da publicação.

## Fluxo recomendado no VPS

O diretório operacional continua privado. No VPS, copie apenas os scripts `export_public_status.py` e `publish_public_status.sh` para uma pasta administrativa fora da aplicação pública.

1. Gere um JSON operacional local com os agregados necessários.
2. Mantenha no VPS um arquivo de rótulos públicos, por exemplo:

   ```json
   {
     "stores": {
       "internal-store-key": "Nome público da loja"
     },
     "sources": {
       "internal-source-key": "Nome público da fonte"
     }
   }
   ```

   As chaves internas são usadas somente no VPS. Apenas os valores públicos entram no snapshot.

3. Execute a exportação:

   ```bash
   python3 export_public_status.py \
     --input /caminho/privado/agregados.json \
     --labels /caminho/privado/rotulos-publicos.json \
     --output /var/lib/offer-hub-public/status.json
   ```

4. Valide o arquivo com `node scripts/validate-status.mjs status.json` antes do envio.
5. Crie um fine-grained personal access token ou GitHub App com acesso somente a este repositório e permissão mínima para disparar o evento de atualização. Armazene-o em um arquivo de ambiente legível apenas pelo usuário do serviço, nunca no repositório.
6. Publique:

   ```bash
   GH_STATUS_TOKEN="carregado-do-ambiente-seguro" ./publish_public_status.sh
   ```

7. Agende a exportação e o envio com um timer do systemd ou cron no VPS. O fluxo não exige porta de entrada no servidor, chave SSH no GitHub Actions ou exposição da origem dos dados.

## Garantias

- O exportador usa uma lista explícita de campos.
- Lojas e fontes precisam de rótulos públicos configurados localmente; entradas sem mapeamento são descartadas.
- Códigos e identificadores de afiliado nunca entram no contrato.
- O token de publicação permanece no VPS e não é transmitido ao site.
- O GitHub Actions valida novamente o snapshot antes de publicar.
- O payload recebido é usado somente no artefato do Pages e não é gravado no histórico Git.

## Estado atual

O site é publicado inicialmente com um snapshot `STALE`, sem métricas inventadas. A atualização periódica começa após instalar os dois scripts no VPS e provisionar a credencial mínima fora do repositório.
