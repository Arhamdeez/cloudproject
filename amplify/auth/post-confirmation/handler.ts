import type { PostConfirmationTriggerHandler } from 'aws-lambda'
import { addUserToDefaultGroup } from '../shared/add-to-default-group'

export const handler: PostConfirmationTriggerHandler = async (event) => {
  await addUserToDefaultGroup(event)
  return event
}
