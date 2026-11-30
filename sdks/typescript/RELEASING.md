# Releasing the TypeScript SDK

The SDK is published to npm as [`@templr/sdk`](https://www.npmjs.com/package/@templr/sdk) by the
[`typescript-sdk-release.yml`](../../.github/workflows/typescript-sdk-release.yml) workflow. It runs only
when a GitHub Release is **published** with a tag that starts with `sdks/typescript/v`; pushes and other
releases never trigger it.

The workflow:

1. Checks that the tag version matches `version` in `package.json`, and fails otherwise.
2. Runs the linter, the type checker and the tests, then builds and packs the package.
3. Publishes it with [Trusted Publishing](https://docs.npmjs.com/trusted-publishers): GitHub proves its
   identity to npm with a short-lived token, so no npm token is stored in the repository, and npm adds a
   [provenance](https://docs.npmjs.com/generating-provenance-statements) statement that links the package
   to this repository and workflow run.

## Choosing the version

Follow [Semantic Versioning](https://semver.org/):

- **Patch** (`0.1.0` → `0.1.1`): bug fixes only.
- **Minor** (`0.1.1` → `0.2.0`): new features, such as a new endpoint, that do not break existing code.
- **Major** (`0.2.0` → `1.0.0`): changes that break existing code, such as a renamed method or removed field.

While the version is `0.x`, minor releases may still contain breaking changes; say so in the changelog.

## Cutting a release

1. In a pull request, set the new version in both `package.json` and `src/version.ts` (a test checks they
   match), and move the `[Unreleased]` entries of `CHANGELOG.md` under a new `## [0.2.0] - YYYY-MM-DD`
   heading.
2. Merge the pull request into `main`.
3. Create and publish the release from `main`, with the tag `sdks/typescript/v0.2.0`:

    ```bash
    gh release create sdks/typescript/v0.2.0 --target main --title "TypeScript SDK v0.2.0" --notes "See sdks/typescript/CHANGELOG.md"
    ```

    Or use the GitHub web UI: **Releases → Draft a new release**, type the new tag
    `sdks/typescript/v0.2.0`, target `main`, and publish.

4. Follow the run under **Actions → Release TypeScript SDK**. If the `npm` environment requires a review,
   approve the deployment there.

A version cannot be published to npm twice. If a release fails after publishing, fix the problem and
release the next patch version.

## One-time setup

npm only lets you add a trusted publisher to a package that already exists, so the first version is
published by hand. Do this once.

### 1. Publish the first version by hand

From a clean checkout of `main`, with `version` set to `0.1.0`:

```bash
cd sdks/typescript
bun install --frozen-lockfile
bun run check
npm login            # An account that belongs to the @templr organization, with two-factor authentication
npm publish --access public
```

`npm publish` builds the package first (`prepack`). This first version has no provenance statement.

### 2. Register the trusted publisher on npm

1. On [npmjs.com](https://www.npmjs.com/package/@templr/sdk), open **Settings** of `@templr/sdk`.
2. Under **Trusted Publisher**, choose **GitHub Actions** and fill in:
    - **Organization or user:** `SebastianUrdaneguiBisalaya`
    - **Repository:** `templr`
    - **Workflow filename:** `typescript-sdk-release.yml`
    - **Environment name:** `npm`
3. A new trusted publisher must complete its first publish within 2 days, or it expires: release the
   next version with the workflow soon after adding it.
4. Recommended: once the workflow has published a version, set **Publishing access** to
   **Require two-factor authentication and disallow tokens**, so only the workflow can publish.

### 3. Create the `npm` environment on GitHub

1. In the repository, go to **Settings → Environments → New environment** and name it `npm`.
2. Recommended: under **Deployment protection rules**, add yourself as a **required reviewer**, so every
   publish waits for your approval.
3. Recommended: under **Deployment branches and tags**, allow only tags matching `sdks/typescript/v*`.
