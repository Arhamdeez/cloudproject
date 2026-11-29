import { defineBackend } from '@aws-amplify/backend'
import { Duration, Fn, Stack } from 'aws-cdk-lib'
import {
  AuthorizationType,
  CognitoUserPoolsAuthorizer,
  Cors,
  LambdaIntegration,
  ResponseType,
  RestApi,
} from 'aws-cdk-lib/aws-apigateway'
import { CfnPolicy, Effect, PolicyDocument, PolicyStatement } from 'aws-cdk-lib/aws-iam'
import {
  Alarm,
  ComparisonOperator,
  Dashboard,
  GraphWidget,
  Metric,
  TreatMissingData,
} from 'aws-cdk-lib/aws-cloudwatch'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { profileFunction } from './functions/profile/resource'
import { postAuthentication } from './auth/post-authentication/resource'
import { postConfirmation } from './auth/post-confirmation/resource'
import { ADMINS_GROUP, USERS_GROUP } from './groups'
import { storage } from './storage/resource'

const backend = defineBackend({
  auth,
  data,
  storage,
  postConfirmation,
  postAuthentication,
  profileFunction,
})

// A user in a Cognito group assumes that group's role, not the default
// authenticated role. Storage access for "the signed-in user" is attached only
// to the default role, so a Google user in Users was denied s3:PutObject.
// The policy lives in the storage stack. Attaching it from the auth stack
// makes auth depend on storage while storage already depends on auth.
const photosBucket = backend.storage.resources.bucket
const storageStack = Stack.of(photosBucket)
const ownPhotos = Fn.join('', [
  photosBucket.bucketArn,
  '/photos/${cognito-identity.amazonaws.com:sub}/*',
])

new CfnPolicy(storageStack, 'UsersPhotoAccess', {
  policyName: 'atelier-users-photos',
  roles: [backend.auth.resources.groups[USERS_GROUP].role.roleName],
  policyDocument: new PolicyDocument({
    statements: [
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:GetObject'],
        resources: [photosBucket.arnForObjects('photos/*')],
      }),
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:ListBucket'],
        resources: [photosBucket.bucketArn],
        conditions: {
          StringLike: {
            's3:prefix': ['photos/*', 'photos/'],
          },
        },
      }),
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:PutObject', 's3:DeleteObject'],
        resources: [ownPhotos],
      }),
    ],
  }),
})

// Admins outrank Users, so an admin session uses the Admins role. That role can
// already read and delete every photo, but it cannot write its own object.
new CfnPolicy(storageStack, 'AdminsPhotoUpload', {
  policyName: 'atelier-admins-photo-put',
  roles: [backend.auth.resources.groups[ADMINS_GROUP].role.roleName],
  policyDocument: new PolicyDocument({
    statements: [
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:PutObject'],
        resources: [ownPhotos],
      }),
    ],
  }),
})

const apiStack = backend.createStack('api-stack')
const profileRestApi = new RestApi(apiStack, 'ProfileRestApi', {
  restApiName: 'atelier-profile',
  cloudWatchRole: false,
  deployOptions: {
    stageName: 'dev',
  },
  defaultCorsPreflightOptions: {
    allowOrigins: Cors.ALL_ORIGINS,
    allowMethods: ['GET', 'OPTIONS'],
    allowHeaders: [
      'Content-Type',
      'Authorization',
      'X-Amz-Date',
      'X-Api-Key',
      'X-Amz-Security-Token',
    ],
  },
})

const authorizer = new CognitoUserPoolsAuthorizer(apiStack, 'ProfileAuthorizer', {
  cognitoUserPools: [backend.auth.resources.userPool],
})

const profileResource = profileRestApi.root.addResource('profile')
profileResource.addMethod(
  'GET',
  new LambdaIntegration(backend.profileFunction.resources.lambda),
  {
    authorizationType: AuthorizationType.COGNITO,
    authorizer,
  },
)

for (const [id, type] of [
  ['Unauthorized', ResponseType.UNAUTHORIZED],
  ['AccessDenied', ResponseType.ACCESS_DENIED],
] as const) {
  profileRestApi.addGatewayResponse(`${id}Cors`, {
    type,
    responseHeaders: {
      'Access-Control-Allow-Origin': "'*'",
      'Access-Control-Allow-Headers': "'Authorization,Content-Type'",
    },
  })
}

const monitoringStack = backend.createStack('monitoring')
const monitorScope = process.env.AWS_BRANCH ?? 'sandbox'
const dashboard = new Dashboard(monitoringStack, 'AtelierDashboard', {
  dashboardName: `atelier-monitoring-${monitorScope}`,
})

const period = Duration.minutes(5)
const profileLambda = backend.profileFunction.resources.lambda
const confirmationLambda = backend.postConfirmation.resources.lambda
const authenticationLambda = backend.postAuthentication.resources.lambda

dashboard.addWidgets(
  new GraphWidget({
    title: 'Profile REST Lambda',
    width: 8,
    left: [profileLambda.metricInvocations({ period })],
    right: [profileLambda.metricErrors({ period })],
  }),
  new GraphWidget({
    title: 'Post Confirmation Lambda',
    width: 8,
    left: [confirmationLambda.metricInvocations({ period })],
    right: [confirmationLambda.metricErrors({ period })],
  }),
  new GraphWidget({
    title: 'Post Authentication Lambda',
    width: 8,
    left: [authenticationLambda.metricInvocations({ period })],
    right: [authenticationLambda.metricErrors({ period })],
  }),
)

dashboard.addWidgets(
  new GraphWidget({
    title: 'API Gateway atelier-profile',
    width: 12,
    left: [
      new Metric({
        namespace: 'AWS/ApiGateway',
        metricName: 'Count',
        dimensionsMap: {
          ApiName: profileRestApi.restApiName,
          Stage: 'dev',
        },
        statistic: 'Sum',
        period,
      }),
    ],
    right: [
      new Metric({
        namespace: 'AWS/ApiGateway',
        metricName: '5XXError',
        dimensionsMap: {
          ApiName: profileRestApi.restApiName,
          Stage: 'dev',
        },
        statistic: 'Sum',
        period,
      }),
    ],
  }),
)

const errorAlarm = new Alarm(monitoringStack, 'ProfileApiErrors', {
  alarmName: `atelier-profile-api-errors-${monitorScope}`,
  alarmDescription:
    'The Cognito-protected profile Lambda recorded at least one error in five minutes.',
  metric: profileLambda.metricErrors({ period, statistic: 'Sum' }),
  threshold: 1,
  evaluationPeriods: 1,
  comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
  treatMissingData: TreatMissingData.NOT_BREACHING,
})

backend.addOutput({
  custom: {
    restApiEndpoint: profileRestApi.url,
    restApiRegion: Stack.of(profileRestApi).region,
    monitoringDashboardName: dashboard.dashboardName,
    monitoringAlarmName: errorAlarm.alarmName,
  },
})
