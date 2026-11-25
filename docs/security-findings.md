# Tool findings

Checked on 25 November 2026 from this repository.

## Production dependencies

`npm audit --omit=dev` reports no vulnerabilities. The deployed site depends on `react`, `react-dom`, `aws-amplify`, and `@aws-amplify/ui-react`. Snyk in `.github/workflows/ci.yml` scans that production set and fails the job on high or critical findings. There is nothing to patch there.

## Development dependencies

`npm audit` including devDependencies reports 49 issues: 4 critical, 38 high, and 7 moderate. They come from the Amplify backend CLI and the CDK packages used only while synthesizing and deploying. They are not imported by the React app and they are not bundled into the Lambda functions. `npm audit fix --force` would move those packages off the versions Amplify 1.25 publishes, so the deploy toolchain would no longer match the framework. I left them in place for that reason.

The underlying advisories are:

- Handlebars JavaScript injection issues, pulled in by the Amplify GraphQL code generators
- Prototype pollution and hash-collision issues in `immutable` and `@graphql-tools/utils`
- `lodash` `_.template` code injection and a prototype-pollution issue in `_.unset`
- A Zod memory-exhaustion issue while validating oversized collections
- Moderate `glob` and `minimatch` denial-of-service issues

None of these run in the browser or in the profile, post-confirmation, or post-authentication Lambdas.

## ESLint, Prettier, and secret scanning

`npm run lint` and `npm run format:check` pass locally. A Gitleaks scan of the source, using `.gitleaks.toml`, reports no leaks. The minified file in `dist/` can trip the generic-api-key rule because of bundled Amplify code; `dist/` is gitignored and excluded from the scan. CodeQL runs in GitHub Actions because it needs GitHub’s code-scanning permissions. The workflow is `.github/workflows/ci.yml`. If either of those jobs reports a finding after the first push, fix it or add a line here with the file, the rule, and why it was kept.
