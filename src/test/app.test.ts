import type { FastifyInstance } from 'fastify'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { createTestServices } from './fakes.js'

let app: FastifyInstance
let ctx: ReturnType<typeof createTestServices>

beforeEach(async () => {
  ctx = createTestServices()
  app = await buildApp(ctx.services, { serveUploads: false })
})

afterEach(async () => {
  await app.close()
})

function auth(token = app.jwt.sign({ sub: 'admin-1', role: 'admin' })) {
  return { authorization: `Bearer ${token}` }
}

async function createCategory(name = 'Web') {
  const response = await app.inject({
    method: 'POST',
    url: '/api/admin/categories',
    headers: auth(),
    payload: { name },
  })
  expect(response.statusCode).toBe(201)
  return response.json<{ id: string; slug: string }>()
}

async function createProject(categoryId: string, name = 'Projeto Um', published = true) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/admin/projects',
    headers: auth(),
    payload: {
      name,
      categoryId,
      tag: 'Produto digital',
      description: 'Descrição',
      artifacts: ['Protótipo'],
      year: '2026',
      role: 'Design',
      published,
    },
  })
  expect(response.statusCode).toBe(201)
  return response.json<{ id: string; slug: string }>()
}

describe('controle de acesso', () => {
  it('bloqueia escrita no Sobre sem token', async () => {
    const response = await app.inject({
      method: 'PUT',
      url: '/api/admin/about',
      payload: {
        eyebrow: '01',
        titleMain: 'Sobre',
        titleAccent: 'mim',
        description: 'texto',
        trajectory: [],
        skills: [],
        activities: [],
        stats: [],
      },
    })
    expect(response.statusCode).toBe(401)
  })

  it('bloqueia token inválido', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/admin/projects',
      headers: auth('token-invalido'),
    })
    expect(response.statusCode).toBe(401)
  })

  it('bloqueia token com papel que não é admin', async () => {
    const token = app.jwt.sign({ sub: 'user-1', role: 'user' } as unknown as {
      sub: string
      role: 'admin'
    })
    const response = await app.inject({
      method: 'GET',
      url: '/api/admin/categories',
      headers: auth(token),
    })
    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('FORBIDDEN')
  })

  it('emite token no login e aceita nas rotas administrativas', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/api/admin/login',
      payload: { email: 'admin@example.com', password: 'senha123' },
    })
    expect(login.statusCode).toBe(200)
    const { token } = login.json<{ token: string }>()

    const response = await app.inject({
      method: 'GET',
      url: '/api/admin/categories',
      headers: auth(token),
    })
    expect(response.statusCode).toBe(200)
  })

  it('rejeita senha errada', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/admin/login',
      payload: { email: 'admin@example.com', password: 'errada' },
    })
    expect(response.statusCode).toBe(401)
  })

  it('protege reordenação e upload de capa', async () => {
    const reorder = await app.inject({
      method: 'PATCH',
      url: '/api/admin/projects/reorder',
      payload: { ids: ['proj-1'] },
    })
    const cover = await app.inject({
      method: 'POST',
      url: '/api/admin/projects/proj-1/cover',
    })
    expect(reorder.statusCode).toBe(401)
    expect(cover.statusCode).toBe(401)
  })
})

describe('domínio do Sobre', () => {
  it('expõe leitura pública e aceita atualização autenticada', async () => {
    const before = await app.inject({ method: 'GET', url: '/api/about' })
    expect(before.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PUT',
      url: '/api/admin/about',
      headers: auth(),
      payload: {
        eyebrow: '01 — Apresentação',
        titleMain: 'Sobre',
        titleAccent: 'mim.',
        description: 'Novo texto',
        trajectory: ['Trajetória'],
        skills: ['Node.js'],
        activities: [{ title: 'Produto digital', description: 'Escopo e entrega' }],
        stats: [{ value: '03', label: 'Anos' }],
      },
    })
    expect(update.statusCode).toBe(200)

    const after = await app.inject({ method: 'GET', url: '/api/about' })
    expect(after.json().description).toBe('Novo texto')
  })

  it('rejeita payload inválido no Sobre', async () => {
    const response = await app.inject({
      method: 'PUT',
      url: '/api/admin/about',
      headers: auth(),
      payload: { eyebrow: '01' },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe('VALIDATION_ERROR')
  })
})

describe('domínio de Projetos e Categorias', () => {
  it('devolve 409 ao excluir categoria em uso, com mensagem explicativa', async () => {
    const category = await createCategory()
    await createProject(category.id)

    const response = await app.inject({
      method: 'DELETE',
      url: `/api/admin/categories/${category.id}`,
      headers: auth(),
    })

    expect(response.statusCode).toBe(409)
    expect(response.json().error.code).toBe('CONFLICT')
    expect(response.json().error.message).toContain('em uso por 1 projeto(s)')
    expect(ctx.categories).toHaveLength(1)
  })

  it('exclui categoria sem projetos', async () => {
    const category = await createCategory('Identidade')
    const response = await app.inject({
      method: 'DELETE',
      url: `/api/admin/categories/${category.id}`,
      headers: auth(),
    })
    expect(response.statusCode).toBe(204)
    expect(ctx.categories).toHaveLength(0)
  })

  it('devolve 409 ao criar categoria com nome repetido', async () => {
    await createCategory('Web')
    const response = await app.inject({
      method: 'POST',
      url: '/api/admin/categories',
      headers: auth(),
      payload: { name: 'Web' },
    })
    expect(response.statusCode).toBe(409)
  })

  it('rejeita projeto com categoria inexistente', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/admin/projects',
      headers: auth(),
      payload: {
        name: 'Projeto',
        categoryId: 'inexistente',
        tag: 'Tag',
        description: 'Desc',
        artifacts: ['Protótipo'],
        year: '2026',
        role: 'Dev',
      },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.message).toContain('Categoria inexistente')
  })

  it('filtra listagem pública por categoria e esconde rascunhos', async () => {
    const web = await createCategory('Web')
    const mobile = await createCategory('Mobile')
    await createProject(web.id, 'Site institucional', true)
    await createProject(mobile.id, 'App de rotinas', true)
    await createProject(web.id, 'Rascunho', false)

    const all = await app.inject({ method: 'GET', url: '/api/projects' })
    expect(all.json()).toHaveLength(2)

    const filtered = await app.inject({ method: 'GET', url: '/api/projects?category=mobile' })
    expect(filtered.json()).toHaveLength(1)
    expect(filtered.json()[0].name).toBe('App de rotinas')
  })

  it('não expõe detalhe de projeto não publicado', async () => {
    const category = await createCategory()
    const project = await createProject(category.id, 'Rascunho secreto', false)

    const hidden = await app.inject({ method: 'GET', url: `/api/projects/${project.slug}` })
    expect(hidden.statusCode).toBe(404)

    await app.inject({
      method: 'PUT',
      url: `/api/admin/projects/${project.id}`,
      headers: auth(),
      payload: { published: true },
    })
    const visible = await app.inject({ method: 'GET', url: `/api/projects/${project.slug}` })
    expect(visible.statusCode).toBe(200)
  })

  it('gera slug único a partir do nome', async () => {
    const category = await createCategory()
    const first = await createProject(category.id, 'Plataforma de cursos')
    const second = await createProject(category.id, 'Plataforma de cursos')
    expect(first.slug).toBe('plataforma-de-cursos')
    expect(second.slug).toBe('plataforma-de-cursos-2')
  })

  it('reeordena projetos autenticado', async () => {
    const category = await createCategory()
    const first = await createProject(category.id, 'Primeiro')
    const second = await createProject(category.id, 'Segundo')

    const response = await app.inject({
      method: 'PATCH',
      url: '/api/admin/projects/reorder',
      headers: auth(),
      payload: { ids: [second.id, first.id] },
    })
    expect(response.statusCode).toBe(200)
    expect(ctx.projects.find((p) => p.id === second.id)?.order).toBe(0)
  })

  it('rejeita corpo com campo desconhecido', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/admin/categories',
      headers: auth(),
      payload: { name: 'Web', enum: ['Web'] },
    })
    expect(response.statusCode).toBe(400)
  })
})
