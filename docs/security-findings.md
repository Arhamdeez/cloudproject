# Tool findings

Checked on 29 November 2026 from this repository.

## Production dependencies

`npm audit --omit=dev` reports no vulnerabilities. The deployed site depends on `react`, `react-dom`, `aws-amplify`, and `@aws-amplify/ui-react`. Snyk in `.github/workflows/ci.yml` scans that production set and fails the job on high or critical findings. There is nothing to patch there.

## Development dependencies

`npm audit` including devDependencies reports 52 issues: 4 critical, 38 high, and 10 moderate. They come from the Amplify backend CLI and the CDK packages used only while synthesizing and deploying. They are not imported by the React app and they are not bundled into the Lambda functions. `npm audit fix --force` would move those packages off the versions Amplify 1.25 publishes, so the deploy toolchain would no longer match the framework. I left them in place for that reason.

The underlying advisories are:

- Handlebars JavaScript injection issues, pulled in by the Amplify GraphQL code generators
- Prototype pollution and hash-collision issues in `immutable` and `@graphql-tools/utils`
- `lodash` `_.template` code injection and a prototype-pollution issue in `_.unset`
- A Zod memory-exhaustion issue while validating oversized collections
- Moderate `glob` and `minimatch` denial-of-service issues

None of these run in the browser or in the profile, post-confirmation, or post-authentication Lambdas.

## ESLint, Prettier, and secret scanning

`npm run lint` and `npm run format:check` pass locally. A Gitleaks 8.30.1 scan of the nine commits, using `.gitleaks.toml`, reports no leaks. The minified file in `dist/` can trip the generic-api-key rule because of bundled Amplify code; `dist/` is gitignored and excluded from the scan. CodeQL runs in GitHub Actions because it needs GitHub’s code-scanning permissions. The workflow is `.github/workflows/ci.yml`.

GitHub is not starting those jobs. Every run on `main` fails in a few seconds with “The job was not started because your account is locked due to a billing issue.” The repository is public, which is enough for CodeQL on the free plan, but the account lock stops the runner before ESLint, Prettier, Gitleaks, CodeQL, or Snyk can start. The Actions secret `SNYK_TOKEN` is also not set. After the billing lock is cleared at https://github.com/settings/billing, add that secret from https://app.snyk.io/account and re-run the workflow. The local lint, format, Gitleaks, and `npm audit --omit=dev` results above are the checks that could be run from this machine.
