# ADR 0001 — Backend do Portfólio em Fastify + TypeScript + Prisma + PostgreSQL

- **Status:** Aceito (implementado)
- **Data:** 30/11/2026
- **Autores:** Thiago
- **Relacionado:** [C4](../c4-backend-portfolio/index.html) · [ERD](../erd-portfolio-api/index.html)

## Contexto

O front do portfólio (`portfolio`) é um Static Site (React 19 + Vite + TS) com dados fixos em `src/data/projects.ts` e textos do Sobre embutidos nos componentes. Para permitir edição de conteúdo sem redeploy e administrar projetos, foi criado o repositório `portfolioApi`, inicialmente vazio, para hospedar a API do backend. Os domínios em escopo são **gerenciamento do Sobre** e **gerenciamento de Projetos**; o contato permanece como `mailto:` por decisão de escopo.

Requisitos não-funcionais relevantes: deploy no Render (Web Service Docker + Static Site), filesystem efêmero em produção, e uma única pessoa administrando o conteúdo.

## Decisão

Implementar a API com a seguinte stack e arquitetura:

1. **HTTP:** Fastify 5 + TypeScript (Node 24), com validação por JSON Schema nativo (Ajv) e `additionalProperties: false` para rejeitar campos desconhecidos.
2. **Persistência:** PostgreSQL 16 + Prisma 7.10.1 com driver adapter `@prisma/adapter-pg`. Migrações versionadas em `prisma/migrations/`.
3. **Autenticação:** JWT (`@fastify/jwt`) com usuário administrador único, criado na inicialização a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD` (`ensureAdmin`). Rotas `/api/admin/*` protegidas por `adminOnly` (401 sem token/inválido, 403 com papel diferente de admin).
4. **Mídia:** servidor de arquivos **da própria API**. `MediaService` grava em `UPLOAD_DIR` com nome UUID e `@fastify/static` publica em `/media/` com `Cache-Control: public, max-age=31536000, immutable`. Sem S3/R2/Cloudinary.
5. **Categorias editáveis:** `Category` é entidade própria (não enum). `Project` guarda `categoryId` (FK). `ProjectValidator` confere existência da categoria.
6. **Exclusão de categoria em uso:** `DELETE /api/admin/categories/:id` retorna **409** com mensagem quando `countProjects(id) > 0`; a FK usa `ON DELETE RESTRICT` como segunda barreira.
7. **Slug imutável:** o slug do projeto é gerado a partir do nome na criação e não é alterado em `PUT`.
8. **Projetos não publicados:** retornam 404 nas rotas públicas.
9. **Sobre:** registro único (`id = 1`), escrita via `upsert`.
10. **CORS:** origens configuráveis por `CORS_ORIGIN`.

## Consequências

### Positivas

- Sem dependência de serviço de storage externo; deploy mais simples e sem custo adicional.
- Validação estrita e tipagem ponta-a-ponta (Prisma + TS + JSON Schema).
- Controle de acesso centralizado em um único preHandler reutilizável.
- Regra de integridade da categoria enforced tanto na aplicação (409 amigável) quanto no banco (FK RESTRICT).
- Testes rápidos e sem banco: repositórios em memória (`src/test/fakes.ts`) exercitam os serviços reais.

### Negativas / trade-offs

- Uploads dependem de filesystem persistente. Em Render (Web Service) o disco é efêmero; é necessário configurar um disco persistente para `UPLOAD_DIR` ou aceitar perda em redeploy.
- Admin único com login/senha: sem auditoria de autor e sem recuperação de senha. Adequado para um portfólio, mas não escala para múltiplos editores.
- `@fastify/static` expõe `/media/` publicamente (leitura anônima), o que é intencional para as imagens.
- Avisos de auditoria restantes vêm do CLI do Prisma (dependência de desenvolvimento) e não afetam o runtime.

## Alternativas consideradas

| Tema | Escolhido | Alternativa descartada | Motivo |
| --- | --- | --- | --- |
| Framework HTTP | Fastify | Express / NestJS | Validação e serialização nativas por JSON Schema; Express exigiria mais boilerplate. NestJS foi considerado pesado para dois domínios. |
| Persistência | PostgreSQL + Prisma | SQLite | Tipagem do modelo no código, migrações versionadas e arrays/JSONB nativos. |
| Storage | Servidor de arquivos local | S3/R2/Cloudinary | Sem dependência externa nem custo; trade-off de persistência no Render documentado. |
| Categoria | Entidade editável | Enum fixo | O usuário precisa adicionar/renomear categorias sem deploy; validação passa a checar existência. |
| Contato | `mailto:` | Envio real (Resend/Formspree) | Fora de escopo por decisão explícita; pode virar domínio depois. |
| Auth | JWT admin único | Token fixo no ambiente | JWT permite expiração/revogação e é padrão; token fixo seria mais simples mas sem auditoria. |

## Implementação

### Endpoints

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

### Migrações

- `20261130000000_init` — cria `AdminUser`, `AboutInfo`, `Category`, `Project` com FK `ON DELETE RESTRICT`.
- `20261130120000_remove_about_title_fields` — remove `eyebrow`, `titleMain`, `titleAccent` de `AboutInfo`.

### Qualidade

- `npm test` — 17 testes (acesso, validação, 409, filtro, publicação, slug único).
- `npm run lint`, `npm run typecheck`, `npm run build` — sem erros.

## Referências

- Diagrama C4: [`docs/c4-backend-portfolio/index.html`](../c4-backend-portfolio/index.html)
- ERD: [`docs/erd-portfolio-api/index.html`](../erd-portfolio-api/index.html)
- README da API: [`README.md`](../../README.md)
