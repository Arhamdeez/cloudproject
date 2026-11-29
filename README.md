# Atelier

A photo wall for the Cloud Computing final project (BCS 9A, Fall 2026, FAST-NU Lahore). Signed-in users upload pictures to Amazon S3 and the wall is stored through AppSync. Google is the sign-in provider.

The graded site is live at https://main.d1okp8bd0qe006.amplifyapp.com. The repository is https://github.com/Arhamdeez/cloudproject. Region is `ap-south-1`. CloudWatch dashboard `atelier-monitoring-main` and alarm `atelier-profile-api-errors-main` are the monitoring resources for that deployment.

The sections below are the order that was used to set the project up. Do the steps from this folder:

```bash
cd ~/Projects/cloud-atelier
```

## Requirement map

| Requirement                                      | Where it lives                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| Google sign-in through Cognito                   | `amplify/auth/resource.ts`, sign-in screen                              |
| Groups `Admins` and `Users`                      | `amplify/groups.ts`                                                     |
| Post Confirmation trigger adds the default group | `amplify/auth/post-confirmation/`                                       |
| Google users also land in `Users`                | `amplify/auth/post-authentication/`                                     |
| GraphQL API, Cognito-protected                   | `amplify/data/resource.ts` (`Photo`)                                    |
| REST API, Cognito-protected                      | `GET /profile` in `amplify/backend.ts` and `amplify/functions/profile/` |
| S3 upload and view                               | `amplify/storage/resource.ts`                                           |
| Amplify deploy on push to `main`                 | `amplify.yml`                                                           |
| Lint, format, secrets, CodeQL, Snyk              | `.github/workflows/ci.yml`                                              |
| CloudWatch logs, dashboard, alarm                | `amplify/backend.ts`                                                    |
| Architecture diagram                             | `docs/architecture.svg`                                                 |
| What the tools reported                          | `docs/security-findings.md`                                             |
| One-page findings                                | `docs/findings.md`                                                      |

## 1. Google OAuth client

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project named `Atelier`.
2. Go to **APIs & Services → OAuth consent screen**. Choose **External**, set the app name to `Atelier`, and use your Gmail address as the support email.
3. On the audience or test-users step, add the same Gmail address. While the app is in testing, Google only lets those addresses sign in.
4. Go to **Credentials → Create credentials → OAuth client ID → Web application**. Name it `Atelier`.
5. Create the client. Copy the client ID and client secret. You will add the redirect URI after the first deploy, when the Cognito domain exists.

## 2. Sign in to AWS

The CLI profile is `ap-south-1`.

```bash
aws login
aws configure get region
```

Leave the region as `ap-south-1`. Cognito, Amplify, AppSync, and the Lambda functions should all stay in that region.

## 3. Prove it locally with a sandbox

```bash
npm install
npx ampx sandbox secret set GOOGLE_CLIENT_ID
npx ampx sandbox secret set GOOGLE_CLIENT_SECRET
npx ampx sandbox
```

The secret commands prompt for the value. Paste each one and press Enter. Do not put them in a file.

When the sandbox finishes, `amplify_outputs.json` is regenerated. In another terminal:

```bash
npm run dev
```

Open http://localhost:5173/. Copy `auth.oauth.domain` from `amplify_outputs.json`. In the Google client, set:

- Authorized JavaScript origins: `http://localhost:5173`
- Authorized redirect URI: `https://<that-domain>/oauth2/idpresponse`

Save the Google client, then sign in with Google. The sandbox is only for local testing. The graded site is the Amplify Hosting URL in the next section, and it has its own user pool and its own domain. Add that domain’s redirect URI as well after the hosting deploy.

## 4. GitHub and the CI checks

Create the repository from this folder and push `main`. Add the instructor and the TA as collaborators, or make the repository public so they can open it.

In the GitHub repository, add an Actions secret named `SNYK_TOKEN`:

1. Sign in at [snyk.io](https://snyk.io/) with GitHub. The free account is enough.
2. Open your Snyk account settings and copy the auth token.
3. In the GitHub repo, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `SNYK_TOKEN`.

The workflow `.github/workflows/ci.yml` runs on every push and pull request:

- Lint (ESLint)
- Format (Prettier)
- Secret scanning (Gitleaks)
- Static analysis (CodeQL)
- Dependencies (Snyk)

If CodeQL reports that code scanning is not available, the repository is private and GitHub Code Security is off. Make the repository public and re-run the workflow. Public repositories can run CodeQL on the free plan.

Production dependencies have no npm audit findings. The Amplify CLI packages in `devDependencies` do. That is written up in `docs/security-findings.md`.

## 5. Amplify Hosting

1. In the Amplify console, in `ap-south-1`, choose **Create new app → Host web app → GitHub**.
2. Select this repository and the `main` branch. Amplify should pick up `amplify.yml`. Let it create a service role if it asks.
3. Before the build can succeed, open **Hosting → Secrets** and add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for `main`. If the first build already failed because the secrets were missing, add them and choose **Redeploy**.
4. When the pipeline is green, open the live URL. It looks like `https://main.<app-id>.amplifyapp.com`.
5. In `amplify_outputs.json` from the build (or Cognito → your user pool → App integration → Domain), copy the new Cognito domain. Add `https://<cognito-domain>/oauth2/idpresponse` to the Google client’s redirect URIs. Add the live site origin to Authorized JavaScript origins.

`amplify/auth/resource.ts` adds `https://<branch>.<app-id>.amplifyapp.com` to the Cognito callback URLs when Amplify sets `AWS_APP_ID` during `pipeline-deploy`. If Google later says the redirect URI does not match, set an Amplify environment variable named `EXTRA_REDIRECT_ORIGINS` to the exact live origin, with and without the trailing slash, comma-separated, and redeploy.

Leave this deployment up until grading is finished. It is sized for the free tier: short Lambda timeouts, 256 MB, and one week of log retention.

## 6. What to click during a demo

1. Sign in with Google. The header should show the **Users** pill. Cognito does not run Post Confirmation for Google, so the Post Authentication Lambda does that group write. Refresh the page if the pill is missing; the app requests a new token after the group is added.
2. To show the Post Confirmation trigger itself, create an email user from the sign-in form, enter the verification code, and sign in. CloudWatch → Log groups → the `post-confirmation` function should contain `Added user to default group` and `PostConfirmation_ConfirmSignUp`.
3. Upload a JPEG or PNG. The file goes to S3 under `photos/<identity-id>/`. The title is a `Photo` row in the DynamoDB table that AppSync created for the model.
4. The **REST proof** panel calls `GET /profile`. API Gateway rejects that call without a Cognito ID token. The JSON includes `requestId`. Search that id in the `profile-api` log group.
5. CloudWatch → Dashboards → `atelier-monitoring-main`. CloudWatch → Alarms → `atelier-profile-api-errors-main`. An OK alarm is a working alarm. The sandbox uses the same names with a `-sandbox` suffix.
6. To show Admins, open the user pool → Groups → `Admins` → Add user, sign out, sign in again, and delete any photo. Other users only see Delete on their own pictures.

## Screenshots for the PDF

Capture these after the live site and the GitHub Actions run are both green:

- Amplify build page for `main`, showing the backend and frontend phases succeeded
- The Actions run with Lint, Format, Gitleaks, CodeQL, and Snyk each visible
- The workflow file is already in `.github/workflows/ci.yml`
- CloudWatch dashboard or the alarm, plus one Lambda log line
- The live app after a Google sign-in, with a photo on the wall and the REST panel filled in

`docs/architecture.svg` is the architecture diagram. `docs/findings.md` is the one-page write-up. The submission file must be named `RollNumber_FinalProject.pdf`, and the GitHub and live links in it must be clickable.

## Scripts

```bash
npm run dev            # local site
npm run build          # typecheck and production build
npm run lint           # ESLint
npm run format:check   # Prettier
npm run sandbox        # cloud sandbox
```
