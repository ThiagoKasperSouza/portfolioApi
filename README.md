# portfolioApi

Backend do portfólio em **Fastify + TypeScript + Prisma 7 + PostgreSQL**. Implementa os dois domínios do diagrama C4: **gerenciamento do Sobre** e **gerenciamento de Projetos**, com **Categorias como lista editável** (não enum) e controle de acesso nas rotas administrativas.

## Estrutura (espelha o C4)

| Camada do C4 | Pasta |
| --- | --- |
| Routes | `src/routes/` |
| Validator (JSON Schema) | `src/schemas.ts` |
| AuthMiddleware | `src/plugins/auth.ts` |
| Services | `src/services/` |
| Repositories (Prisma) | `src/repositories/prisma.ts` |
| MediaService + servidor de arquivos | `src/services/media.ts`, `src/app.ts` (`/media/`) |
| Modelo de dados | `prisma/schema.prisma` + `prisma/migrations/` |

## Como rodar

```bash
npm install
cp .env.example .env          # ajuste DATABASE_URL, JWT_SECRET e ADMIN_*
docker compose up -d db       # PostgreSQL local
npm run prisma:generate
npm run prisma:migrate        # aplica a migração inicial
npm run db:seed               # categorias Web/Mobile/Identidade + registro do Sobre
npm run dev
```

O servidor cria/atualiza o usuário administrador a partir de `ADMIN_EMAIL` e `ADMIN_PASSWORD` na inicialização (`ensureAdmin`). Troque as senhas padrão antes de expor a API.

Para produção: `npm run prisma:deploy`, `npm run build` e `npm start`. O `UPLOAD_DIR` precisa apontar para um volume persistente — o filesystem de um Web Service no Render é efêmero e os arquivos enviados não sobrevivem a um redeploy. Use um disco persistente (ou monte o mesmo diretório em `/media`).

## Controle de acesso

- `POST /api/admin/login` é público e devolve um JWT com `sub` e `role: 'admin'`.
- Todas as rotas `/api/admin/*` usam o preHandler `adminOnly`: verificam o JWT (`401` se ausente/inválido) e o papel (`403` se não for admin).
- Rotas públicas: `GET /api/about`, `GET /api/categories`, `GET /api/projects`, `GET /api/projects/:slug`. Projetos não publicados retornam `404` nas rotas públicas.
- Nunca expor `JWT_SECRET` ou credenciais do banco no front.

## Regra da categoria em uso

`DELETE /api/admin/categories/:id` verifica `countProjects(id)` antes de excluir. Se houver projetos associados, responde **409**:

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "Categoria \"Web\" está em uso por 2 projeto(s). Reatribua ou remova esses projetos antes de excluí-la."
  }
}
```

A FK usa `ON DELETE RESTRICT` como segunda barreira no banco. Renomear uma categoria não altera o `slug`, para não quebrar filtros e links já publicados.

## Endpoints

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | `/api/about` | público |
| PUT | `/api/admin/about` | admin |
| POST | `/api/admin/about/portrait` | admin (multipart, campo `file`) |
| GET | `/api/categories` | público (somente ativas) |
| GET | `/api/admin/categories` | admin (todas) |
| POST | `/api/admin/categories` | admin |
| PUT | `/api/admin/categories/:id` | admin |
| DELETE | `/api/admin/categories/:id` | admin (409 se em uso) |
| GET | `/api/projects?category=<slug>` | público (somente publicados) |
| GET | `/api/projects/:slug` | público |
| GET | `/api/admin/projects` | admin (todos) |
| POST | `/api/admin/projects` | admin |
| PUT | `/api/admin/projects/:id` | admin |
| PATCH | `/api/admin/projects/reorder` | admin |
| DELETE | `/api/admin/projects/:id` | admin |
| POST | `/api/admin/projects/:id/cover` | admin (multipart) |
| POST | `/api/admin/uploads` | admin (multipart; devolve nome + link do artefato) |
| POST | `/api/admin/login` | público |

Imagens aceitas: JPEG, PNG e WebP, até 5 MB. Artefatos de projeto são enviados via `POST /api/admin/uploads` e salvos como `{ name, url }` em `Project.artifacts`.

## Servidor de arquivos

Não há dependência de S3/R2. O próprio Fastify faz o upload e a entrega das imagens:

- Os arquivos são gravados em `UPLOAD_DIR` (`uploads/` por padrão) com nome UUID pequeno.
- `@fastify/static` os publica em `GET /media/<arquivo>` com `Cache-Control: public, max-age=31536000, immutable`.
- `PUBLIC_BASE_URL` define o host usado nas URLs devolvidas pela API (`http://localhost:3000/media/...` em desenvolvimento). Ajuste-a para o domínio público em produção.
- As rotas de escrita continuam exigindo admin; a leitura de `/media/` é pública.

## Deploy no Render (Web Service)

O Render não aceita `docker-compose.yml` diretamente. Separe em dois recursos:

1. **PostgreSQL (Managed)** — crie um banco no Render e copie a `DATABASE_URL` (use a *Internal Database URL* se a API estiver no mesmo account/region).
2. **Web Service (Docker)** — aponte para este repositório, Root Directory `portfolioApi` (ou a raiz, se o repo for só a API), runtime **Docker**. O Render detecta o `Dockerfile`.

Variáveis de ambiente no Web Service:

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | URL do Postgres do Render |
| `JWT_SECRET` | segredo longo e aleatório |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | credenciais do admin |
| `PUBLIC_BASE_URL` | `https://<seu-servico>.onrender.com` |
| `CORS_ORIGIN` | URLs do front (separadas por vírgula). `localhost`/`127.0.0.1` em qualquer porta são sempre aceitos para o painel Electron local |
| `UPLOAD_DIR` | `/app/uploads` (se usar disco persistente) |
| `NODE_ENV` | `production` |

- **Migrações:** o `CMD` do Dockerfile roda `prisma migrate deploy` antes de subir; alternativamente use o *Pre-Deploy Command* do Render com `node_modules/.bin/prisma migrate deploy`.
- **Disco persistente:** em *Disks*, monte um volume em `/app/uploads` (mínimo 1 GB) para não perder as imagens em redeploy. Sem disco, os uploads sobrevivem apenas enquanto a instância estiver viva.
- **Health check:** use `/health` (ou `/`).
- **Seed:** rode uma vez via *Shell* do Render ou localmente apontando para a URL externa: `DATABASE_URL=... npm run db:seed`.

## Deploy em OCI (instância com Docker)

Para uma VM na Oracle Cloud (ou qualquer VPS com Docker), use o compose de produção, que roda as migrações uma única vez antes de subir a API:

```bash
# 1. Na VM, clone o repo e entre em portfolioApi
cp .env.production.example .env.production
# edite .env.production com senhas e URLs reais

# 2. Suba banco + migração + API
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

# 3. (Opcional) seed inicial
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm \
  -e DATABASE_URL="postgresql://portfolio:SENHA@db:5432/portfolio?schema=public" \
  migrate sh -c 'node_modules/.bin/prisma db seed'
```

Arquitetura do compose:
- `db` — Postgres 16 com volume `pgdata` persistente e healthcheck.
- `migrate` — container one-shot que roda `prisma migrate deploy` e encerra; a API só inicia após ele concluir com sucesso (`service_completed_successfully`).
- `api` — imagem da API, com volume `uploads` montado em `/app/uploads` para persistir as imagens.

Notas para OCI:
- Libere a porta 3000 (ou 80/443) nas *Security Lists* / *Network Security Groups* da instância e no firewall do SO (`iptables`/`firewalld`).
- Para HTTPS, coloque um proxy reverso (Caddy ou nginx) na frente da API, ou use um Load Balancer da OCI com certificado. Caddy com `reverse_proxy localhost:3000` e domínio configurado obtém o certificado automaticamente.
- O `UPLOAD_DIR` já aponta para `/app/uploads`, que está no volume persistente do compose — não se perde em redeploy.
- Atualizações: `git pull && docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build`. As migrações novas são aplicadas automaticamente pelo container `migrate`.

## Qualidade

```bash
npm test          # 17 testes: acesso, validação, 409, filtro, publicação, slug
npm run lint
npm run typecheck
npm run build
```

Os testes usam repositórios em memória (`src/test/fakes.ts`) com os serviços reais — não exigem PostgreSQL.
