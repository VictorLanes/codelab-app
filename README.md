# CodeLab

Simulador de linguagens de programação para Android — escreva o código e veja a execução no próprio celular, **100% offline**.

| Linguagem | Motor |
|---|---|
| Python 3.12 | Pyodide (CPython em WebAssembly) |
| C++ | JSCPP (interpretador educacional — `iostream`, `cstdio`, `cmath`, `cstring`, `iomanip`, vetores, funções, recursão) |
| PHP 8.3 | php-wasm |
| JavaScript | motor do WebView |
| Portugol (VisualG) | interpretador próprio (`js/portugol.js`) |
| HTML / CSS / JS | pré-visualização ao vivo com console |
| SQL | SQLite (sql.js) |

Recursos: editor com realce de sintaxe e números de linha, barra de símbolos para o teclado do celular, entrada de dados (`input`, `cin`, `leia`, `prompt`), marcação da linha com erro, arquivos salvos por linguagem, exemplos prontos, tema preto e tema branco.

## Instalar
Baixe o `CodeLab.apk` na página de [Releases](../../releases/latest). Cada push na `main` gera uma nova versão pelo GitHub Actions.
