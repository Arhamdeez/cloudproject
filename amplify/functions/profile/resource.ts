import { defineFunction } from '@aws-amplify/backend'

export const profileFunction = defineFunction({
  name: 'profile-api',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  memoryMB: 256,
  logging: {
    retention: '1 week',
  },
})
