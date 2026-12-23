# Vendata Xtream (app MSX integrado ao painel)

## Como funciona
1. Ao abrir, o app mostra o **MAC** e o **código de 6 dígitos** do aparelho. Os dois ficam guardados na TV.
2. O app consulta o painel em `/api/device`, enviando o MAC e o código.
3. Na primeira vez, o aparelho aparece no painel como **pendente**.
4. No painel, o administrador cadastra a **lista** (URL `get.php` do fornecedor), informa o **código** do aparelho para validar, define a **validade** e ativa o aparelho.
5. Na próxima consulta (botão **Atualizar**), o painel devolve a lista e o app mostra as categorias e os canais.

## Passos para o administrador
- No painel, abra o aparelho pelo MAC.
- Cadastre a lista (URL `get.php?username=...&password=...&type=m3u_plus&output=hls`).
- Informe o código de 6 dígitos mostrado na TV, no campo de ativação.
- Defina a validade e marque como ativo.

## Upload (somente pasta de teste)
- Envie a pasta `msx-xtream/` para `public_html/` no Hostinger. Não use `/msx/`, que é a produção.
- Parâmetro de início para o MSX: `https://player.vendatasistemas.com.br/msx-xtream/start.json`

## Limites conhecidos
- Se o fornecedor usar `http://`, o navegador pode bloquear a chamada da lista (conteúdo misto). É o principal ponto a validar na TV.
- Se o armazenamento local da TV não funcionar, o MAC e o código mudam a cada abertura e o cadastro não vale.
- O painel limita tentativas: muitas consultas seguidas retornam "Muitas tentativas".
