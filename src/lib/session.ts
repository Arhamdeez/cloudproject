import { fetchAuthSession, fetchUserAttributes } from 'aws-amplify/auth'

export type SessionProfile = {
  email: string
  groups: string[]
}

function groupsFrom(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string')
  }

  if (typeof value === 'string' && value.length > 0) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
  }

  return []
}

export async function loadSession(username: string): Promise<SessionProfile> {
  const session = await fetchAuthSession({ forceRefresh: true })
  const groups = groupsFrom(session.tokens?.idToken?.payload['cognito:groups'])

  let email = username
  try {
    const attributes = await fetchUserAttributes()
    if (attributes.email) {
      email = attributes.email
    }
  } catch {
    email = username
  }

  return { email, groups }
}

export async function currentIdentityId(): Promise<string> {
  let session = await fetchAuthSession()
  if (!session.identityId) {
    session = await fetchAuthSession({ forceRefresh: true })
  }

  if (!session.identityId) {
    throw new Error('S3 credentials are not ready. Sign out and sign in again.')
  }

  return session.identityId
}
