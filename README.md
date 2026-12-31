# Financeiro Pessoal

Sistema de planejamento financeiro pessoal com **cenários (Plano A, B, C…)**, feito em Next.js (App Router) + Tailwind CSS.
O app é para uma única pessoa: o cadastro só fica aberto enquanto não existe nenhuma conta. Os planos são persistidos em banco (SQLite/libSQL via `@libsql/client`).

## Como rodar

Requisitos: Node.js 20.9+.

1. Crie um arquivo `.env` (ou `.env.local`) com um segredo JWT forte (obrigatório):

```bash
JWT_SECRET=coloque_aqui_um_segredo_forte_e_unico_com_16+_chars
```

2. Instale e rode:

```bash
npm install
npm run dev        # http://localhost:3000
```

Produção local: `npm run build && npm start`. Testes: `npm test`.

> **Importante:** `JWT_SECRET` é obrigatório em desenvolvimento e produção. Sem ele, a autenticação falha de forma segura (não há segredo padrão). Ao trocar o segredo, sessões anteriores deixam de valer.

## O que o sistema faz

- **Abas de planos** (A, B, C) + botão **Criar Novo Plano** (em branco ou copiando outro plano). Cada plano = um arquivo JSON.
  Planos criados por você podem ser excluídos (×); A, B e C são protegidos.
- **Salário**: entra sozinho nas receitas todo mês, no dia do pagamento. Reajustes valem do mês escolhido em diante.
- **Entradas** por data; adicione receitas avulsas ou recorrentes no mês selecionado.
- **Saídas** em **Fixos / Variáveis / Dívidas**, cada uma com dia de vencimento e checkbox **Pago**.
- **Gastos variáveis**: formulário com descrição, valor, data de pagamento e "Já pago".
- **Resumo do mês**: Sobra = Entradas − Saídas · Reserva = 50% da sobra · Caixa livre = 50% da sobra.
- **Fluxo de caixa dia a dia**: cruza dias de recebimento com dias de vencimento, desenha o gráfico de saldo e emite alertas (🚨 saldo insuficiente / ⚠️ margem apertada < R$ 100).
- **Editar valores**: clique em qualquer valor para editar ("Só este mês" ou "Este e próximos").
- **13º salário**: opcional. Depois de adicionado, as parcelas estimadas de novembro e dezembro acompanham o salário.
- **Horizonte**: o plano mostra sempre os próximos 12 meses e mantém os meses passados como histórico.
- **Visão geral** de todos os meses para comparar sobra, reserva e caixa.

## Estrutura

```
app/
  page.jsx, layout.jsx, globals.css
  login/, register/           páginas de autenticação
  api/auth/*                  login, register, logout, me (sessão via cookie JWT)
  api/plans/route.js          GET lista · POST cria plano
  api/plans/[id]/route.js     GET lê · PUT salva · DELETE exclui
components/
  Dashboard.jsx               estado, salvamento automático, composição da tela
  PlanTabs.jsx                abas + criar/renomear/excluir plano
  CashSummary.jsx             entradas / saídas / sobra / reserva / caixa
  CashflowTimeline.jsx        alertas + gráfico + tabela do saldo diário
  IncomeList.jsx, ExpenseList.jsx, AmountCell.jsx, YearOverview.jsx
lib/
  finance.mjs                 lógica de cálculo e simulação (pura)
  plan-saver.mjs              fila de salvamento (novas tentativas e conflito entre abas)
  plan-schema.mjs             formato dos planos: conversão de versões antigas e horizonte
  seed.mjs                    dados iniciais dos planos
  storage.mjs                 regras de acesso a planos por usuário
  db.mjs                      persistência em SQLite/libSQL
  auth.mjs                    hash de senha + JWT de sessão
proxy.js                      proteção de rotas (páginas) e 401 para APIs protegidas
data/                         banco local (quando usa file:), seeds JSON
```

## Premissas e Configurações

- **Saldo inicial**: configure o seu saldo real em "Saldo em conta no início do plano".
- **Salvamento automático**: ~0,35 s após cada alteração; o status aparece no topo da página. Se falhar, o app tenta de novo; se o plano mudou em outra aba ou aparelho, pergunta qual versão manter.
- **Cópia de segurança**: quando o formato dos planos muda, o app guarda o plano como estava (Dados & Backup → Cópia anterior).
- **Desfazer**: exclusões de lançamentos, caixinhas e movimentações podem ser desfeitas por 10 segundos.
