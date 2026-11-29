# Guia do Daniel — por onde começar

Guia passo a passo, curto. Cobre **o que ler primeiro**, **a ordem**, e **as tarefas**.
Os teus próximos passos são: estudar o mercado, construir o mapa mental do projeto e
desenhar o modelo relacional.

---

## 0. Ler primeiro (ordem recomendada)

| # | Documento | Porquê |
|---|---|---|
| 1 | `especificacao/README.md` | Índice e regras de manutenção da especificação. |
| 2 | `especificacao/01-visao-e-objetivos.md` | Perceber o produto e os diferenciais. |
| 3 | `especificacao/02-ambito-e-funcionalidades.md` | O que entra na versão simulada. |
| 4 | `especificacao/03-atores-e-permissoes.md` | Quem usa e o que pode fazer. |
| 5 | `especificacao/04-fluxos-de-utilizacao.md` | Como as tarefas se desenrolam. |
| 6 | `especificacao/05-regras-de-negocio.md` | As regras que o sistema cumpre. |
| 7 | `especificacao/06-modelo-de-dados.md` | Esboço do modelo — o teu ponto de partida. |
| 8 | `especificacao/07-arquitetura-tecnica.md` | Stack e divisão de camadas. |
| 9 | `especificacao/08-glossario.md` | Vocabulário (usar de forma consistente). |
| 10 | `especificacao/09-decisoes-abertas.md` | O que falta decidir. |

Depois (consulta): `project-structure/ESTRUTURA.md` e `FRONTEND.md`;
`visao-e-descricao-tecnica.md` (narrativa de negócio); `riseup-pads/` (cópias dos pads).

---

## 1. Pesquisa de mercado (mapa mental)

1. Abre `prompts-claude.md` e usa a secção **A** (A1 → A4, por esta ordem).
2. Preenche a **matriz comparativa** e identifica as lacunas que o Ordinare preenche.
3. Guarda as conclusões em `especificacao/01-visao-e-objetivos.md` (secção concorrência).
4. Regista sempre a **data** e a **fonte** de cada preço.

> Usa a skill `pesquisa-mercado` (ou o prompt A1) para não começar do zero.

## 2. Modelo relacional

1. Lê `especificacao/06-modelo-de-dados.md` (o esboço já lá está).
2. Usa `prompts-claude.md` secção **C**: C1 → C3 → **C4 (revisão crítica)** → C5 (SQL) → C7 (seed).
3. Aplica a revisão do C4 e atualiza o `06-modelo-de-dados.md` **e** os pads
   `riseup-pads/modelo-er-sim.txt` / `modelo-er.txt`.
4. Cria `backend/database/01_schema.sql`, `02_views.sql`, `03_seed.sql` quando o back-end existir.

## 3. Regras de negócio

1. Confirma/refina `especificacao/05-regras-de-negocio.md` (numeradas `RNxx`).
2. Usa o prompt **B2** para transformar regras em *user stories* com critérios de aceitação.
3. Marca o que é essencial para a versão simulada.

## 4. Decisões em aberto

1. Revê `especificacao/09-decisoes-abertas.md`.
2. Leva as questões ❓ (Q01–Q10) ao grupo e decide com o Gustavo e o Miguel.
3. Quando decidires, atualiza o estado (✅) e o glossário se o termo mudar.

---

## 5. Preparar o ambiente técnico (quando começares a programar)

1. Criar `backend/` e `frontend/` seguindo `project-structure/ESTRUTURA.md`.
2. Base de dados MySQL no Laragon (nome sugerido `ordinare`, utilizador `ordinare_app`).
3. `requirements.txt`: `fastapi`, `uvicorn`, `sqlalchemy`, `pymysql`, `bcrypt`, `pydantic`.
4. Criar `arrancar.bat` e `parar.bat` (arrancar/parar o Uvicorn com duplo-clique).
5. Migrar o protótipo: `src/js/app/dados.js` passa a falar com `/api/v1` (só este ficheiro
   e o cliente de API devem mudar).

## 6. Checklist rápido antes de fechar uma tarefa

- [ ] Atualizei a especificação (fonte de verdade) e o pad online correspondente.
- [ ] O modelo/regras que mexi continuam coerentes com o glossário.
- [ ] Preços/dados de mercado têm **data** e **fonte**.
- [ ] Nada de segredos (`.env`, credenciais) no Git.
- [ ] As páginas que toquei continuam a abrir e funcionar.

---

## Onde guardar cada coisa

| Tipo de conteúdo | Onde |
|---|---|
| Especificação (visão, âmbito, regras, modelo) | `_context/especificacao/` |
| Arquitetura técnica | `_context/project-structure/` |
| Cópias dos pads online | `_context/riseup-pads/` (curtas, em sincronia) |
| Prompts para investigação | `_context/prompts-claude.md` |
| Regras para a IA (Cline) | `.clinerules/` |
| Skills da IA | `.cline/skills/` |

> **Skills:** ver `.cline/skills/README.md`. As skills `ordinare-frontend`, `ordinare-backend`,
> `ordinare-dados` e `pesquisa-mercado` carregam só quando são relevantes (poucos tokens).
