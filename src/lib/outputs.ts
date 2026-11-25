import outputs from '../../amplify_outputs.json'

export const amplifyOutputs = outputs

export const backendReady = outputs.auth.user_pool_id !== 'placeholder'

export const restApiEndpoint = outputs.custom.restApiEndpoint
