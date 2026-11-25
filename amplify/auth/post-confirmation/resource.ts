import { defineFunction } from '@aws-amplify/backend'
import { USERS_GROUP } from '../../groups'

export const postConfirmation = defineFunction({
  name: 'post-confirmation',
  resourceGroupName: 'auth',
  runtime: 22,
  timeoutSeconds: 10,
  memoryMB: 256,
  environment: {
    GROUP_NAME: USERS_GROUP,
  },
  logging: {
    retention: '1 week',
  },
})
