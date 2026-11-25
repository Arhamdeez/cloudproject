import { type ClientSchema, a, defineData } from '@aws-amplify/backend'
import { ADMINS_GROUP } from '../groups'

const schema = a.schema({
  Photo: a
    .model({
      title: a.string().required(),
      caption: a.string(),
      imageKey: a.string().required(),
      ownerUsername: a.string(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.authenticated().to(['read']),
      allow.group(ADMINS_GROUP).to(['read', 'update', 'delete']),
    ]),
})

export type Schema = ClientSchema<typeof schema>

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
})
