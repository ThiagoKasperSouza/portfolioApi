const text = { type: 'string', minLength: 1 } as const

export const loginBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'password'],
  properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 1 } },
} as const

export const aboutBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'description',
    'trajectory',
    'skills',
    'activities',
    'stats',
  ],
  properties: {
    description: text,
    trajectory: { type: 'array', items: text, default: [] },
    skills: { type: 'array', items: text, default: [] },
    activities: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'description'],
        properties: { title: text, description: text },
      },
      default: [],
    },
    stats: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['value', 'label'],
        properties: { value: text, label: text },
      },
      default: [],
    },
  },
} as const

export const idParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', minLength: 1 } },
} as const

export const slugParamsSchema = {
  type: 'object',
  required: ['slug'],
  properties: { slug: { type: 'string', minLength: 1 } },
} as const

export const categoryCreateSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name'],
  properties: {
    name: text,
    order: { type: 'integer', minimum: 0, default: 0 },
    active: { type: 'boolean', default: true },
  },
} as const

export const categoryUpdateSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: text,
    order: { type: 'integer', minimum: 0 },
    active: { type: 'boolean' },
  },
} as const

export const projectListQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: { category: { type: 'string', minLength: 1 } },
} as const

export const projectCreateSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'categoryId', 'tag', 'description', 'artifacts', 'year', 'role'],
  properties: {
    name: text,
    categoryId: text,
    tag: text,
    description: text,
    artifacts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name'],
        properties: {
          name: text,
          url: { type: 'string', default: '' },
        },
      },
      default: [],
    },
    year: text,
    role: text,
    repositoryUrl: { type: 'string' },
    order: { type: 'integer', minimum: 0, default: 0 },
    published: { type: 'boolean', default: false },
  },
} as const

export const projectUpdateSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: text,
    categoryId: text,
    tag: text,
    description: text,
    artifacts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name'],
        properties: {
          name: text,
          url: { type: 'string', default: '' },
        },
      },
      default: [],
    },
    year: text,
    role: text,
    repositoryUrl: { type: ['string', 'null'] },
    order: { type: 'integer', minimum: 0 },
    published: { type: 'boolean' },
  },
} as const

export const reorderSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['ids'],
  properties: { ids: { type: 'array', items: text, minItems: 1 } },
} as const
