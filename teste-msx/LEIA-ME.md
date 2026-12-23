# Vendata Xtream Teste (app de teste MSX)

App de teste mínimo para validar, na TV, o fluxo Xtream: digitar a URL do painel, listar categorias, listar canais e tocar um canal. Não é produção.

## Instalação (somente em pasta de teste)
1. Envie os arquivos para `public_html/msx-xtream/` no Hostinger. Não use `/msx/`, que é a produção.
2. Confira que estes arquivos ficaram acessíveis:
   - https://player.vendatasistemas.com.br/msx-xtream/start.json
   - https://player.vendatasistemas.com.br/msx-xtream/boot.json
   - https://player.vendatasistemas.com.br/msx-xtream/index.html
3. Na TV, abra o app pela URL de `start.json` (mesmo método usado no diagnóstico).

## Uso
- Digite a URL completa, por exemplo `http://HOST/get.php?username=USUARIO&password=SENHA`, usando o teclado da tela.
- `ABC` alterna maiúsculas; `Apagar` remove o último caractere.
- `Conectar` valida a conta e lista as categorias.
- Escolha uma categoria, depois um canal. O canal é aberto no player nativo da TV.

## O que observar
- Se aparecer "falha de rede, CORS, conteúdo misto ou certificado" logo após Conectar, o problema está na comunicação da página HTTPS com o painel HTTP. Anote a mensagem e a marca/modelo da TV.
- Se a autenticação passar e as categorias aparecerem, o fluxo Xtream funciona na TV.
- Se o canal abrir, anote se o vídeo começou e quanto tempo levou.

## Privacidade
- A URL e a senha ficam só na memória do app. Nada é gravado na TV nem no servidor.
- Após os testes, apague a pasta `msx-xtream/` do servidor e troque a senha de teste.

## Identificação do aparelho
- Na primeira abertura, o app gera um MAC fixo (`02:XX:XX:XX:XX:XX`) e um código de 6 dígitos. Os dois ficam salvos no armazenamento local da TV e aparecem na tela inicial.
- Cadastre o MAC e o código no painel para validar o aparelho.
- Se o armazenamento local não estiver disponível na TV, o MAC muda a cada abertura. Nesse caso, a tela mostra um aviso (na página de PC) e o cadastro não vale.
