import { defineStorage } from '@aws-amplify/backend'
import { ADMINS_GROUP } from '../groups'

export const storage = defineStorage({
  name: 'atelierPhotos',
  access: (allow) => ({
    'photos/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.authenticated.to(['read']),
      allow.groups([ADMINS_GROUP]).to(['read', 'delete']),
    ],
  }),
})
