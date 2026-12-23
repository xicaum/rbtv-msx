# Plano: fork para IPTV via Xtream Codes (MSX)

Fork de benzac-de/rbtv-msx (GPL-3.0-or-later) para uso pessoal.

## Marco 1 (em andamento)
- [x] `src/scripts/xtream.ts`: parse da URL do painel, montagem de URLs da API e de canais ao vivo, parse de autenticação, categorias e canais.
- [ ] Cliente HTTP usando `tvx.Services.ajax` (mesmas regras de CORS/mixed content do MSX).
- [ ] Configuração de credenciais em tempo de execução (nunca no código nem no repositório).
- [ ] Menu "Categorias" > "Canais" usando a API Xtream, mantendo a interface atual.
- [ ] Reprodução via `video:<url>` com `buildLiveStreamUrl`.

## Marcos seguintes
- Substituir os dados RBTV (shows, beans, pins) por categorias, canais, VOD e séries.
- Histórico e favoritos por canal.
- Textos da interface de alemão para português.
- Testes físicos em Samsung e LG antes de qualquer uso.

## Riscos conhecidos
- O painel de teste bloqueou `get.php` com 403 a partir do PC; a origem da recusa ainda não foi confirmada.
- `max_connections=1` pode derrubar sessões concorrentes durante os testes.
- Credenciais de teste foram expostas em conversa: trocar a senha após os testes.
