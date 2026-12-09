# Estrutura sugerida — Python / FastAPI / **SQLAlchemy Core (execute-only)**

> Complementa: `FRONTEND.md` (front-end) e `../especificacao/07-arquitetura-tecnica.md`.
>
> ✅ **Esta é a variante recomendada para o back-end do Ordinare.**

---

## 1. Princípios

1. **Três camadas:** `api` (HTTP) → `services` (negócio) → `repositories` (SQL).
2. **SQL só nos repositories**, escrito à mão com `text()` e **parâmetros ligados**. Sem ORM, sem `select()`, sem "magia".
3. **SQLAlchemy só pela infraestrutura:** pool de ligações, transações, tradução de erros, dialectos.
4. **API-first** e **tudo versionado**: o SQL está em ficheiros `.py`, revisto no Git.
5. **Um domínio = 4 ficheiros** (router, service, repository, schema) — mecânico e previsível.

---

## 2. Árvore de pastas

```
Ordinare/
├── backend/
│   ├── app/
│   │   ├── main.py                  # app FastAPI: routers + serve o front estático (ver §2)
│   │   ├── config/
│   │   │   ├── settings.py          # .env (DATABASE_URL, APP_ENV, SECRET_KEY)
│   │   │   ├── database.py          # engine + SessionLocal (ÚNICO sítio com SQLAlchemy "infra")
│   │   │   └── security.py          # bcrypt, tokens, dependências de perfil
│   │   ├── api/
│   │   │   ├── deps.py              # get_db, utilizador_atual, exigir_perfis
│   │   │   └── v1/
│   │   │       ├── auth.py  transacoes.py  orcamentos.py  metas.py  grupos.py
│   │   │       ├── contribuicoes.py # contribuições para metas partilhadas
│   │   │       ├── notificacoes.py  # orçamento, metas em risco, lembretes
│   │   │       └── admin.py         # back-office: utilizadores, moderação
│   │   ├── schemas/                 # Pydantic (validação + contrato)
│   │   │   ├── comum.py  auth.py  transacao.py  meta.py  grupo.py
│   │   ├── services/                # REGRAS DE NEGÓCIO + transações
│   │   │   ├── base_service.py
│   │   │   └── auth_service.py  transacao_service.py  meta_service.py
│   │   │       grupo_service.py  contribuicao_service.py  notificacao_service.py
│   │   ├── repositories/            # SQL (text() + parâmetros) — um por entidade
│   │   │   ├── base_repository.py
│   │   │   └── utilizador_repository.py  transacao_repository.py  meta_repository.py
│   │   │       grupo_repository.py  contribuicao_repository.py  auditoria_repository.py
│   │   └── core/
│   │       ├── erros.py             # RegraNegocio, NaoEncontrado, SemPermissao + handlers
│   │       └── logs.py              # logging + auditoria
│   ├── database/
│   │   ├── 01_schema.sql            # tabelas, índices, FKs, UNIQUE
│   │   ├── 02_views.sql             # vistas de leitura (ex.: vw_progresso_meta)
│   │   └── 03_seed.sql              # dados de teste
│   ├── tests/                       # pytest (usa uma BD ordinare_test)
│   ├── requirements.txt             # fastapi, uvicorn, sqlalchemy, pymysql, bcrypt, pydantic
│   ├── .env.example
│   └── README.md                    # correr + convenções + regras de ouro
├── frontend/                        # ← o CLIENTE (pasta irmã de backend/) — ver FRONTEND.md
└── README.md                        # documento de negócio (mantém-se)
```

### Porque é que o `frontend/` é uma pasta irmã (e não vive dentro de `backend/`)

O front é o **cliente**; o backend é o **servidor**. São responsabilidades diferentes e é bom que se veja isso na
estrutura: (a) sabe-se logo onde mexer, (b) o front pode passar a ser servido por outro servidor
(Apache/Nginx/CDN) **sem tocar no backend**, e (c) a divisão de trabalho fica explícita na própria árvore.

**Em desenvolvimento é o FastAPI que serve a pasta** (mesma origem → sem CORS). Isso resolve-se em dois sítios:

```python
# app/config/settings.py
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[3]        # .../Ordinare
FRONTEND_DIR = RAIZ / "frontend"
```

```python
# app/main.py
app.include_router(auth.router, prefix="/api/v1")   # 1) TODOS os routers da API primeiro
app.include_router(transacoes.router, prefix="/api/v1")
# … e só NO FIM:
app.mount("/", StaticFiles(directory=settings.FRONTEND_DIR, html=True), name="frontend")
```

> ⚠️ **Ordem importa:** montar `/` **apanha tudo** o que não foi tratado antes. Se for montado antes dos routers,
> a API deixa de responder e devolve o `index.html`. Montar sempre **no fim**.

---

## 3. Papel de cada camada

| Camada | Sabe o quê | **Não** sabe | Devolve |
|---|---|---|---|
| `api/v1/*.py` | HTTP, query string, corpo, perfil | SQL, regras | `schemas` |
| `services/*.py` | Regras RN01–RN61, transações | HTTP, SQL | dicionários/`schemas` |
| `repositories/*.py` | SQL da sua entidade, `text()`, parâmetros | Regras, HTTP | dicionários (`mappings()`) |
| `schemas/*.py` | Tipos e formatos | Negócio | — |
| `config/database.py` | Ligação, pool, sessão | Domínio | — |

**Regra de dependência (uma direção só):** `api → services → repositories → config/database`.

---

## 4. Exemplo vertical completo

**Funcionalidade:** *listar as transações do utilizador autenticado* + *registar uma contribuição*.

### 4.1 `config/database.py` — definido **uma única vez** no projeto

```python
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

engine = create_engine(os.environ["DATABASE_URL"],   # mysql+pymysql://ordinare_app:***@127.0.0.1/ordinare
                       pool_pre_ping=True, pool_size=5, pool_recycle=1800)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
```

### 4.2 Repository — SQL escrito à mão, sempre com parâmetros

```python
# app/repositories/transacao_repository.py
from sqlalchemy import text

class TransacaoRepository:
    def __init__(self, sessao):
        self.db = sessao

    def listar_por_utilizador(self, utilizador_id: int) -> list[dict]:
        sql = text("""
            SELECT id, tipo, valor, data, descricao
              FROM transacao
             WHERE utilizador_id = :uid
             ORDER BY data DESC
        """)                                          # ← nunca f-string!
        return self.db.execute(sql, {"uid": utilizador_id}).mappings().all()

    def pertence_ao_utilizador(self, transacao_id: int, utilizador_id: int) -> bool:
        sql = text("""SELECT 1 FROM transacao
                       WHERE id = :id AND utilizador_id = :uid LIMIT 1""")
        return self.db.execute(sql, {"id": transacao_id, "uid": utilizador_id}).scalar() is not None
```

```python
# app/repositories/contribuicao_repository.py  (exemplo: registar uma contribuição numa meta)
from sqlalchemy import text

class ContribuicaoRepository:
    def __init__(self, sessao):
        self.db = sessao

    def registar(self, meta_id: int, utilizador_id: int, valor: float) -> int:
        sql = text("""
            INSERT INTO contribuicao (meta_id, utilizador_id, valor, data)
            VALUES (:meta_id, :uid, :valor, CURRENT_DATE)
        """)
        return self.db.execute(sql, {"meta_id": meta_id, "uid": utilizador_id, "valor": valor}).rowcount
```

### 4.3 Service — regras de negócio e transações

```python
# app/services/contribuicao_service.py
from sqlalchemy import text
from app.config.database import SessionLocal
from app.core.erros import RegraNegocio, NaoEncontrado, SemPermissao

class ContribuicaoService:
    def __init__(self, db):
        self.db = db
        self.repo = ContribuicaoRepository(db)
        self.metas = MetaRepository(db)

    def registar(self, utilizador, meta_id: int, valor: float) -> None:
        # regra de pertença (anti-IDOR) antes de escrever
        if not self.metas.pertence_ao_utilizador(meta_id, utilizador["id"]):
            raise SemPermissao("Esta meta não pertence a uma conta ou grupo do utilizador")
        linhas = self.repo.registar(meta_id, utilizador["id"], valor)
        if linhas == 0:
            raise NaoEncontrado("Não foi possível registar a contribuição")
```

### 4.4 Transação composta (o ganho do SQLAlchemy)

```python
# app/services/convite_service.py → aceitar convite (3 escritas: tudo ou nada)
def aceitar_convite(convite_id: int, utilizador_id: int) -> None:
    with SessionLocal.begin() as db:
        ConviteRepository(db).atualizar_estado(convite_id, "aceite")
        MembroRepository(db).adicionar_a_grupo(convite_id, utilizador_id, "membro")
        AuditoriaRepository(db).registar(utilizador_id, "convite.aceite", convite_id)
```

### 4.5 Router — só transporte

```python
# app/api/v1/contribuicoes.py
router = APIRouter(prefix="/metas", tags=["metas"])

@router.post("/{meta_id}/contribuicoes", status_code=201)
def contribuir(meta_id: int, corpo: ContribuicaoIn, db=Depends(get_db),
               user=Depends(exigir_perfis("responsavel", "membro"))):
    ContribuicaoService(db).registar(user, meta_id, corpo.valor)
    return {"success": True, "data": {"estado": "registada"}}
```

---

## 5. Convenções

| Tema | Regra |
|---|---|
| SQL | `text()` + dicionário de parâmetros. **Proibido** `f-string`, `%` e `+` em SQL |
| Identificadores dinâmicos | `ORDER BY` / coluna → **lista branca**; nunca interpolados |
| Nomes | `snake_case` (Python e BD), tabelas em PT (`transacao`, `meta`, `contribuicao`, `grupo`) |
| Rotas | `/api/v1/<recurso>`; ações como sub-recurso (`/metas/{id}/contribuicoes`) |
| Respostas | `{"success": true, "data": ...}` / `{"success": false, "error": {...}}` |
| Códigos | 200 · 201 · 400 regra · 401 · 403 · 404 · 409 duplicado · 500 |
| Erros | `IntegrityError` → `409`; exceções de domínio → handler único |

---

## 6. Segurança nesta variante

| Medida | Onde |
|---|---|
| `bcrypt` para passwords | `core/security.py` |
| Prepared statements (100%) | todos os `repositories` |
| Autorização por perfil | `api/deps.py` |
| Anti-IDOR | condições de pertença **dentro das queries** |
| Transações | `services` |
| CSRF/sessão/tokens | `core/security.py` + middleware |
| Auditoria | `AuditoriaRepository` chamado pelos services |

---

## 7. Regras de ouro + escalar

1. Novo domínio = `repositories/x_repository.py` + `services/x_service.py` + `api/v1/x.py` + `schemas/x.py`.
2. **Todo o SQL vive nos repositories** — nada de queries nos services ou routers.
3. `ORDER BY`/nomes de coluna só por lista branca.
4. Erros de duplicado (`IntegrityError`) tratados no repository, traduzidos no handler global.
5. Testes: cada endpoint tem um teste de caminho feliz e um de acesso negado.

**Vantagem:** quando o esquema muda, altera-se **um só sítio** (a query). Sem *stored procedures* para sincronizar.
