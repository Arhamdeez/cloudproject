import { defineAuth, secret } from '@aws-amplify/backend'
import { ADMINS_GROUP, USERS_GROUP } from '../groups'
import { postAuthentication } from './post-authentication/resource'
import { postConfirmation } from './post-confirmation/resource'

function unique(urls: string[]): string[] {
  return [...new Set(urls.filter((url) => url.length > 0))]
}

function hostedOrigins(): string[] {
  const origins: string[] = []
  const appId = process.env.AWS_APP_ID
  const branch = process.env.AWS_BRANCH

  if (appId && branch) {
    const base = `https://${branch}.${appId}.amplifyapp.com`
    origins.push(`${base}/`, base)
  }

  const extra = process.env.EXTRA_REDIRECT_ORIGINS
  if (extra) {
    for (const origin of extra.split(',')) {
      origins.push(origin.trim())
    }
  }

  return origins
}

const localOrigins = ['http://localhost:5173/', 'http://localhost:5173']
const redirectUrls = unique([...hostedOrigins(), ...localOrigins])

export const auth = defineAuth({
  loginWith: {
    email: true,
    externalProviders: {
      google: {
        clientId: secret('GOOGLE_CLIENT_ID'),
        clientSecret: secret('GOOGLE_CLIENT_SECRET'),
        scopes: ['email', 'profile', 'openid'],
        attributeMapping: {
          email: 'email',
        },
      },
      scopes: ['EMAIL', 'PROFILE', 'OPENID'],
      callbackUrls: redirectUrls,
      logoutUrls: redirectUrls,
    },
  },
  groups: [ADMINS_GROUP, USERS_GROUP],
  triggers: {
    postConfirmation,
    postAuthentication,
  },
  access: (allow) => [
    allow.resource(postConfirmation).to(['addUserToGroup']),
    allow.resource(postAuthentication).to(['addUserToGroup']),
  ],
})
