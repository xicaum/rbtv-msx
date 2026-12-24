# Vendata relay (repassador de lista)

Problema que resolve: a TV abre o app em HTTPS, mas o fornecedor só responde em HTTP. Este relay fica entre os dois: a TV fala HTTPS com o relay, e o relay fala HTTP com o fornecedor.

## Requisitos
- Um servidor **fora do Hostinger** (VPS pequeno). O Hostinger foi recusado pelo fornecedor nos testes.
- Node.js 18 ou mais novo.
- Um domínio com **HTTPS** apontando para o servidor (ex.: `relay.seudominio.com`). Sem HTTPS a TV bloqueia as chamadas.

## Instalação
1. Copie `server.js` para o servidor.
2. Rode com as variáveis:
   ```
   PORT=8080 ALLOWED_HOSTS=HOST_DO_FORNECEDOR ALLOWED_ORIGIN=https://player.vendatasistemas.com.br node server.js
   ```
   Use somente o host (ex.: `11tudookb.com`), sem `http://` e sem caminho.
3. Coloque um proxy HTTPS na frente (Caddy ou nginx) apontando para `localhost:8080`, com certificado válido.
4. Teste: `https://relay.seudominio.com/health` deve responder `{"ok":true,...}`.
5. No app, edite `RELAY` em `app.js` com `https://relay.seudominio.com` e envie o pacote novo.

## Segurança
- Só repassa para hosts em `ALLOWED_HOSTS`. Não é um proxy aberto.
- Só aceita as ações `get_live_categories`, `get_live_streams`, `get_vod_categories` e `get_series_categories`.
- Limite de 120 chamadas por minuto por IP.
- Não grava usuário, senha nem a query nos logs.
- Credenciais trafegam só dentro de HTTPS, da TV até o relay.

## Limite conhecido
- Se o fornecedor também recusar o IP do VPS, o relay não resolve. Nesse caso, o teste vai mostrar "Fornecedor não respondeu" com o status vindo do relay.
- O vídeo (HLS) ainda vai direto ao fornecedor em HTTP. Esse ponto precisa de teste na TV.
