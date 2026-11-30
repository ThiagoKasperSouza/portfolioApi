import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'

export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly code = 'ERROR',
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export const notFound = (message: string) => new HttpError(404, message, 'NOT_FOUND')
export const badRequest = (message: string) => new HttpError(400, message, 'BAD_REQUEST')
export const conflict = (message: string) => new HttpError(409, message, 'CONFLICT')
export const forbidden = (message = 'Acesso restrito a administradores.') =>
  new HttpError(403, message, 'FORBIDDEN')
export const unauthorized = (message = 'Credenciais inválidas ou ausentes.') =>
  new HttpError(401, message, 'UNAUTHORIZED')

export function errorHandler(
  error: FastifyError | HttpError,
  _request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof HttpError) {
    return reply.code(error.statusCode).send({
      error: { code: error.code, message: error.message },
    })
  }

  if (error.validation) {
    const field = error.validation[0]?.instancePath || 'corpo da requisição'
    return reply.code(400).send({
      error: { code: 'VALIDATION_ERROR', message: `Dados inválidos em ${field}.` },
    })
  }

  if (error.statusCode === 401 || error.code?.startsWith('FST_JWT') || error.code?.startsWith('FST_ERR_JWT')) {
    return reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Token inválido ou ausente.' } })
  }

  console.error(error)
  return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' } })
}
