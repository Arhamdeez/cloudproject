import { fetchAuthSession } from 'aws-amplify/auth'
import { restApiEndpoint } from './outputs'

export type ProfileResponse = {
  message: string
  username: string | null
  email: string | null
  sub: string | null
  groups: string[]
  isAdmin: boolean
  requestId: string
}

export async function fetchProfile(): Promise<ProfileResponse> {
  const session = await fetchAuthSession()
  const token = session.tokens?.idToken?.toString()
  if (!token) {
    throw new Error('No Cognito ID token on this session.')
  }

  const endpoint = `${restApiEndpoint.replace(/\/$/, '')}/profile`
  const response = await fetch(endpoint, {
    headers: { Authorization: token },
  })
  const text = await response.text()

  let body: Partial<ProfileResponse> & { message?: string } = {}
  if (text) {
    try {
      body = JSON.parse(text) as ProfileResponse
    } catch {
      throw new Error(`REST API returned an unreadable response (${response.status}).`)
    }
  }

  if (!response.ok) {
    throw new Error(body.message ?? `REST call failed (${response.status}).`)
  }

  return body as ProfileResponse
}
