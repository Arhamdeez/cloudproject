import type { APIGatewayProxyHandler, APIGatewayProxyResult } from 'aws-lambda'
import { ADMINS_GROUP } from '../../groups'

function readGroups(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item))
  }

  if (typeof value !== 'string' || value.trim() === '') {
    return []
  }

  const trimmed = value.trim()
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item))
      }
    } catch {
      return []
    }
  }

  return trimmed
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

function json(statusCode: number, body: unknown): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  }
}

export const handler: APIGatewayProxyHandler = async (event) => {
  const claims = event.requestContext.authorizer?.claims as
    Record<string, unknown> | undefined
  const groups = readGroups(claims?.['cognito:groups'])
  const username =
    typeof claims?.['cognito:username'] === 'string' ? claims['cognito:username'] : null
  const email = typeof claims?.email === 'string' ? claims.email : null
  const sub = typeof claims?.sub === 'string' ? claims.sub : null

  console.log(
    JSON.stringify({
      message: 'Protected profile request',
      requestId: event.requestContext.requestId,
      username,
      groups,
    }),
  )

  if (!sub) {
    return json(401, {
      message: 'A valid Cognito user is required.',
      requestId: event.requestContext.requestId,
    })
  }

  return json(200, {
    message: 'Cognito-protected REST call succeeded.',
    username,
    email,
    sub,
    groups,
    isAdmin: groups.includes(ADMINS_GROUP),
    requestId: event.requestContext.requestId,
  })
}
