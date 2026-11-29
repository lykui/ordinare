# 04 — Fluxos de utilização

Fluxos principais, do ponto de vista de quem usa. Cada passo descreve o objetivo e o
resultado esperado.

## 1. Registo

1. O visitante abre `register.html` e escolhe o tipo de conta: **Pessoal** ou **Empresarial**.
2. Se **Empresarial**, aparece o campo "Nome da empresa" e o e-mail passa a ter de ser
   empresarial (não Gmail/Hotmail). ❓ validar regra de e-mail.
3. Preenche nome completo, **@username**, e-mail, palavra-passe (mín. 8) e confirmação.
   - O **username tem sempre um `@` à frente** (mostrado no campo, não escrito pelo utilizador).
4. Aceita os termos e submete.
5. Se a conta é **Pessoal**, aparece o passo "queres criar já um grupo?":
   - **Criar um grupo** → nome, tipo (Dividir despesas / Caixa comum), outros membros (opcional).
     Quem regista fica **responsável**.
   - **Agora não** → vai direto para o dashboard.
6. Entra no dashboard.

> Nota de implementação atual: os dados do registo passam pela URL e são gravados no
> dashboard (`dados.js → aplicarRegistoDoEndereco`). Com back-end real, isto passa a um POST.

## 2. Login

1. O visitante abre `login.html`.
2. Introduz **@username ou e-mail** + palavra-passe.
3. Pode marcar "manter sessão iniciada".
4. Entra no dashboard.
5. ❓ "Esqueci-me da palavra-passe" — ainda não implementado.

## 3. Dashboard (conta pessoal)

1. Vê o resumo do mês: saldo, rendimentos, despesas e taxa de poupança.
2. Vê gráficos: últimos 6 meses e despesas por categoria.
3. Vê últimas transações e progresso dos objetivos.
4. Navega no menu lateral: **Dashboard · Transações · Orçamentos · Objetivos**.

## 4. Registar uma transação

1. Em **Transações**, preenche valor, data, descrição, categoria e tipo (rendimento/despesa).
2. Se a categoria for **Outros**, pode criar uma nova categoria. ❓ (existe no plano)
3. Guarda. Os totais e gráficos atualizam.

## 5. Definir / acompanhar um objetivo

1. Em **Objetivos**, cria uma meta com nome, valor-alvo e (opcional) prazo.
2. Acompanha a barra de progresso.
3. O dashboard mostra quanto ainda pode gastar sem se desviar da meta.

## 6. Criar e gerir um grupo (Em conjunto)

1. Na tab **Em conjunto**, cria um grupo: nome, tipo e membros.
2. Abre o grupo e vê:
   - **Dividir despesas** → aba "Membros e acertos" (quem deve a quem).
   - **Caixa comum** → aba "Membros e caixa" (quota de cada um).
3. Regista despesas do grupo e, na despesa, escolhe **entre quem** dividir.
4. Define a regra: **partes iguais** ou **valores fixos** (€ ou % por membro).
5. O sistema calcula o saldo de cada um e sugere os pagamentos de acerto.
6. ❓ Convites formais a membros (link/pendente) e notificações de adesão.

## 7. Sair de um grupo

1. O membro pede para sair.
2. O sistema verifica bloqueios (ver `05-regras-de-negocio.md → RN30`):
   - responsável tem de transferir o papel primeiro;
   - caixa: não pode ter movimentos no mês;
   - dividir: contas têm de estar acertadas.
3. Se não houver bloqueios, sai.

## 8. Notificações ❓

1. O utilizador configura que tipos quer receber e em que dispositivos.
2. O sistema envia avisos: orçamento perto do limite, metas em risco, gastos fixos a chegar,
   lembretes de registo, atividade do grupo, celebrações, segurança.
3. Tudo **opcional e configurável** (evitar ruído).
