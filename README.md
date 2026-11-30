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
| MediaService (local/S3) | `src/services/media.ts` |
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

Para produção: `npm run prisma:deploy`, `npm run build` e `npm start`. Em ambientes com filesystem efêmero (Render), use `MEDIA_DRIVER=s3` com um bucket S3/R2.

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
| POST | `/api/admin/login` | público |

Imagens aceitas: JPEG, PNG e WebP, até 5 MB. No modo local ficam em `uploads/` e são servidas em `/media/`.

## Qualidade

```bash
npm test          # 17 testes: acesso, validação, 409, filtro, publicação, slug
npm run lint
npm run typecheck
npm run build
```

Os testes usam repositórios em memória (`src/test/fakes.ts`) com os serviços reais — não exigem PostgreSQL.
