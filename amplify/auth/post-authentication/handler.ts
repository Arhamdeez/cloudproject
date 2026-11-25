import type { PostAuthenticationTriggerHandler } from 'aws-lambda'
import { addUserToDefaultGroup } from '../shared/add-to-default-group'

/**
 * Google sign-in does not run the Post Confirmation trigger.
 * Post Authentication runs for every successful sign-in, including Google,
 * and performs the same group assignment.
 */
export const handler: PostAuthenticationTriggerHandler = async (event) => {
  await addUserToDefaultGroup(event)
  return event
}
