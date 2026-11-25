import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider'

const client = new CognitoIdentityProviderClient({})

type GroupEvent = {
  userName: string
  userPoolId: string
  triggerSource: string
}

/**
 * Puts a confirmed or newly signed-in user in the default Users group.
 * AdminAddUserToGroup is safe to call again if the user is already a member.
 */
export async function addUserToDefaultGroup(event: GroupEvent): Promise<void> {
  const groupName = process.env.GROUP_NAME ?? 'Users'

  try {
    const response = await client.send(
      new AdminAddUserToGroupCommand({
        GroupName: groupName,
        UserPoolId: event.userPoolId,
        Username: event.userName,
      }),
    )

    console.log(
      JSON.stringify({
        message: 'Added user to default group',
        groupName,
        username: event.userName,
        userPoolId: event.userPoolId,
        triggerSource: event.triggerSource,
        requestId: response.$metadata.requestId,
      }),
    )
  } catch (error) {
    console.error(
      JSON.stringify({
        message: 'Failed to add user to default group',
        groupName,
        username: event.userName,
        userPoolId: event.userPoolId,
        triggerSource: event.triggerSource,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
    )
  }
}
