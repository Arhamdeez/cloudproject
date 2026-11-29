# What I learned

Atelier is a small photo wall, but the path from the button to the picture is a chain of identities, not a server with routes.

Amazon Cognito is the front door. Google is only an identity provider. Cognito creates the user, issues the tokens, and writes group membership into the ID token as `cognito:groups`. Three different AWS checks trust that login. AppSync accepts the token for the Photo model, so listing and creating photos is the Cognito-protected GraphQL operation. API Gateway runs a Cognito authorizer on `GET /profile` and only then invokes the profile Lambda, which is the protected REST operation. S3 does not read the user-pool token. The identity pool exchanges it for temporary credentials, and those credentials upload and read objects under `photos/{identityId}/`.

The group trigger is narrower than the sentence “when a new user joins.” Post Confirmation runs after an email user confirms the account. AWS does not run it for Google sign-in. The required Post Confirmation Lambda still adds every confirmed email user to `Users`. A Post Authentication Lambda performs the same `AdminAddUserToGroup` call so a Google user lands in `Users` as well. Calling it again is harmless if the user is already a member. `Admins` is the second group. I add someone to it in the Cognito console, and that person can delete any photo because the new token contains the group. A normal user can delete only their own.

I never created a DynamoDB table. The Photo model did. Amplify generated the table, the resolvers, and the owner column. The authorization is still a decision I had to make: the owner can change their row, any signed-in user can read the wall, and Admins can delete. The object key in the row is just a pointer at the S3 object. The database does not store the bytes.

Continuous integration and continuous deployment are two pipelines. GitHub Actions answers whether the commit is safe to keep: ESLint, Prettier, Gitleaks, CodeQL, and Snyk. Amplify answers whether that commit should become the running app, by deploying the backend and then the Vite build on every push to `main`. A green Actions run does not deploy anything. A successful Amplify build does not lint.

The part I would have treated as optional is the part that makes the chain checkable. Each Lambda writes to CloudWatch Logs and keeps them for a week. The dashboard `atelier-monitoring-main` graphs invocations and errors for the three functions and for API Gateway. The alarm `atelier-profile-api-errors-main` is there for the profile Lambda. The REST response includes the API Gateway request id, so a click in the browser can be found in the log.

What changed for me is the definition of done. The button working is not the end of the feature. I need to be able to say which principal called which service, which token allowed it, which trigger put the user in a group, and which log proves that it happened.
