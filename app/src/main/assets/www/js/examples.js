window.EXAMPLES = {
  python: [
    { name: 'Olá, mundo', code:
`# Seu primeiro programa em Python
nome = input("Qual é o seu nome? ")
print(f"Olá, {nome}! Bem-vindo ao CodeLab.")
` },
    { name: 'Tabuada', code:
`n = int(input("Tabuada de qual número? "))

for i in range(1, 11):
    print(f"{n} x {i:2} = {n * i:3}")
` },
    { name: 'Classes e listas', code:
`class Produto:
    def __init__(self, nome, preco, qtd):
        self.nome = nome
        self.preco = preco
        self.qtd = qtd

    def total(self):
        return self.preco * self.qtd


estoque = [
    Produto("Camiseta", 49.90, 12),
    Produto("Calça", 129.90, 5),
    Produto("Boné", 39.90, 20),
]

print(f"{'PRODUTO':<10} {'QTD':>4} {'TOTAL':>10}")
print("-" * 26)
for p in sorted(estoque, key=lambda p: p.total(), reverse=True):
    print(f"{p.nome:<10} {p.qtd:>4} {p.total():>10.2f}")

print("-" * 26)
print(f"{'Geral':<15} {sum(p.total() for p in estoque):>10.2f}")
` },
  ],
  cpp: [
    { name: 'Olá, mundo', code:
`#include <iostream>
using namespace std;

int main() {
    cout << "Olá, mundo!" << endl;
    return 0;
}
` },
    { name: 'Média de notas', code:
`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    int n;
    cout << "Quantas notas? ";
    cin >> n;

    double soma = 0, nota;
    for (int i = 1; i <= n; i++) {
        cout << "Nota " << i << ": ";
        cin >> nota;
        soma += nota;
    }

    double media = soma / n;
    cout << fixed << setprecision(2);
    cout << "Média: " << media << endl;
    cout << (media >= 7 ? "Aprovado" : "Reprovado") << endl;
    return 0;
}
` },
    { name: 'Fibonacci (recursão)', code:
`#include <iostream>
using namespace std;

int fib(int n) {
    if (n < 2) return n;
    return fib(n - 1) + fib(n - 2);
}

int main() {
    int v[10];
    for (int i = 0; i < 10; i++) v[i] = fib(i);

    for (int i = 0; i < 10; i++)
        cout << v[i] << " ";
    cout << endl;
    return 0;
}
` },
  ],
  php: [
    { name: 'Olá, mundo', code:
`<?php
$nome = "Victor";
echo "Olá, $nome!\\n";
echo "Hoje é " . date("d/m/Y") . "\\n";
` },
    { name: 'Arrays e funções', code:
`<?php
$clientes = [
    ["nome" => "Ana",   "compras" => 1250.50],
    ["nome" => "Bruno", "compras" => 320.00],
    ["nome" => "Carla", "compras" => 980.75],
];

function categoria(float $valor): string {
    return match (true) {
        $valor >= 1000 => "Ouro",
        $valor >= 500  => "Prata",
        default        => "Bronze",
    };
}

usort($clientes, fn($a, $b) => $b["compras"] <=> $a["compras"]);

foreach ($clientes as $c) {
    printf("%-6s R$ %8.2f  %s\\n", $c["nome"], $c["compras"], categoria($c["compras"]));
}

$total = array_sum(array_column($clientes, "compras"));
echo "\\nTotal: R$ " . number_format($total, 2, ",", ".") . "\\n";
` },
    { name: 'Classe', code:
`<?php
class Conta {
    private float $saldo = 0;

    public function __construct(public string $titular) {}

    public function depositar(float $v): void { $this->saldo += $v; }

    public function sacar(float $v): bool {
        if ($v > $this->saldo) return false;
        $this->saldo -= $v;
        return true;
    }

    public function saldo(): float { return $this->saldo; }
}

$c = new Conta("Victor");
$c->depositar(500);
echo $c->sacar(200) ? "Saque ok\\n" : "Saldo insuficiente\\n";
echo $c->sacar(900) ? "Saque ok\\n" : "Saldo insuficiente\\n";
echo "Saldo de {$c->titular}: " . $c->saldo() . "\\n";
` },
  ],
  javascript: [
    { name: 'Olá, mundo', code:
`const nome = prompt("Qual é o seu nome?");
console.log(\`Olá, \${nome}! Bem-vindo ao CodeLab.\`);
` },
    { name: 'Arrays e objetos', code:
`const vendas = [
  { mes: "Jan", valor: 1200 },
  { mes: "Fev", valor: 980 },
  { mes: "Mar", valor: 1530 },
  { mes: "Abr", valor: 1710 },
];

const total = vendas.reduce((s, v) => s + v.valor, 0);
const melhor = vendas.reduce((a, b) => (b.valor > a.valor ? b : a));

console.log("Total:", total);
console.log("Média:", (total / vendas.length).toFixed(2));
console.log("Melhor mês:", melhor.mes);
console.table(vendas);
` },
    { name: 'Async / Promise', code:
`const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function contagem() {
  for (let i = 3; i > 0; i--) {
    console.log(i + "...");
    await esperar(600);
  }
  console.log("Pronto! 🚀");
}

contagem();
` },
  ],
  portugol: [
    { name: 'Olá, mundo', code:
`algoritmo "OlaMundo"
var
   nome: caractere
inicio
   escreva("Digite seu nome: ")
   leia(nome)
   escreval("Olá, ", nome, "!")
fimalgoritmo
` },
    { name: 'Média do aluno', code:
`algoritmo "MediaAluno"
var
   n1, n2, media: real
inicio
   escreva("Primeira nota: ")
   leia(n1)
   escreva("Segunda nota: ")
   leia(n2)
   media <- (n1 + n2) / 2
   escreval("Média: ", media:5:2)
   se media >= 7 entao
      escreval("Situação: APROVADO")
   senao
      se media >= 5 entao
         escreval("Situação: RECUPERAÇÃO")
      senao
         escreval("Situação: REPROVADO")
      fimse
   fimse
fimalgoritmo
` },
    { name: 'Vetor e função', code:
`algoritmo "MaiorDoVetor"
var
   v: vetor[1..5] de inteiro
   i: inteiro

funcao maior(): inteiro
var
   k, m: inteiro
inicio
   m <- v[1]
   para k de 2 ate 5 faca
      se v[k] > m entao
         m <- v[k]
      fimse
   fimpara
   retorne m
fimfuncao

inicio
   para i de 1 ate 5 faca
      v[i] <- aleatorio(1, 100)
      escreva(v[i], " ")
   fimpara
   escreval()
   escreval("Maior valor: ", maior())
fimalgoritmo
` },
    { name: 'Menu com escolha', code:
`algoritmo "Calculadora"
var
   a, b: real
   op: caractere
inicio
   escreva("Primeiro número: ")
   leia(a)
   escreva("Operação (+ - * /): ")
   leia(op)
   escreva("Segundo número: ")
   leia(b)
   escolha op
   caso "+"
      escreval("Resultado: ", a + b)
   caso "-"
      escreval("Resultado: ", a - b)
   caso "*"
      escreval("Resultado: ", a * b)
   caso "/"
      se b = 0 entao
         escreval("Não existe divisão por zero")
      senao
         escreval("Resultado: ", a / b)
      fimse
   outrocaso
      escreval("Operação inválida")
   fimescolha
fimalgoritmo
` },
  ],
  html: [
    { name: 'Página simples', code:
`<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: sans-serif; padding: 24px; }
    h1 { border-bottom: 3px solid #000; padding-bottom: 8px; }
    button { padding: 12px 20px; font-size: 16px; border: 2px solid #000;
             background: #000; color: #fff; border-radius: 10px; }
  </style>
</head>
<body>
  <h1>Minha página</h1>
  <p>Você clicou <b id="n">0</b> vezes.</p>
  <button onclick="clicar()">Clique aqui</button>

  <script>
    let total = 0;
    function clicar() {
      total++;
      document.getElementById("n").textContent = total;
      console.log("Clique número", total);
    }
  </script>
</body>
</html>
` },
    { name: 'Formulário', code:
`<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: sans-serif; padding: 20px; max-width: 420px; }
    label { display: block; margin-top: 12px; font-weight: bold; }
    input, select { width: 100%; padding: 10px; margin-top: 4px; box-sizing: border-box; }
    ul { padding-left: 18px; }
  </style>
</head>
<body>
  <h2>Cadastro de clientes</h2>
  <form id="f">
    <label>Nome <input id="nome" required></label>
    <label>Plano
      <select id="plano"><option>Básico</option><option>Pro</option></select>
    </label>
    <button style="margin-top:16px;padding:10px 18px">Cadastrar</button>
  </form>
  <ul id="lista"></ul>

  <script>
    document.getElementById("f").onsubmit = (e) => {
      e.preventDefault();
      const li = document.createElement("li");
      li.textContent = nome.value + " — " + plano.value;
      lista.appendChild(li);
      console.log("Cadastrado:", nome.value);
      nome.value = "";
    };
  </script>
</body>
</html>
` },
  ],
  sql: [
    { name: 'Criar e consultar', code:
`-- Cria a tabela
CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  cidade TEXT,
  idade INTEGER
);

-- Insere registros
INSERT INTO clientes (nome, cidade, idade) VALUES
  ('Ana', 'Rio de Janeiro', 28),
  ('Bruno', 'Niterói', 35),
  ('Carla', 'Rio de Janeiro', 22),
  ('Diego', 'São Paulo', 41);

-- Consulta
SELECT * FROM clientes WHERE cidade = 'Rio de Janeiro';

SELECT cidade, COUNT(*) AS total, AVG(idade) AS media_idade
FROM clientes
GROUP BY cidade
ORDER BY total DESC;
` },
    { name: 'JOIN entre tabelas', code:
`CREATE TABLE produtos (id INTEGER PRIMARY KEY, nome TEXT, preco REAL);
CREATE TABLE vendas (id INTEGER PRIMARY KEY, produto_id INTEGER, qtd INTEGER);

INSERT INTO produtos VALUES (1, 'Camiseta', 49.9), (2, 'Calça', 129.9), (3, 'Boné', 39.9);
INSERT INTO vendas (produto_id, qtd) VALUES (1, 3), (2, 1), (1, 2), (3, 5);

SELECT p.nome,
       SUM(v.qtd) AS unidades,
       ROUND(SUM(v.qtd * p.preco), 2) AS faturamento
FROM vendas v
JOIN produtos p ON p.id = v.produto_id
GROUP BY p.nome
ORDER BY faturamento DESC;

UPDATE produtos SET preco = preco * 1.1 WHERE id = 3;
SELECT * FROM produtos;
` },
  ],
};
