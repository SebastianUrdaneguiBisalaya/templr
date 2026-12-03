# Manual: releasing the SDKs

The commands to run when a new version of an SDK is released. Each SDK has its own release guide with
the details and the one-time setup: [Python](sdks/python/RELEASING.md),
[TypeScript](sdks/typescript/RELEASING.md) and [Go](sdks/go/RELEASING.md).

A release is a GitHub Release whose tag is `sdks/<sdk>/vX.Y.Z`. Publishing it starts the release workflow
of that SDK, which checks that the tag matches the SDK version, runs the checks and publishes. No token or
secret is needed: PyPI and npm use Trusted Publishing, and Go reads the tag.

## 1. Choose the version

Follow [Semantic Versioning](https://semver.org/):

- **Patch** (`0.1.0` → `0.1.1`): bug fixes only.
- **Minor** (`0.1.1` → `0.2.0`): new features, such as a new endpoint.
- **Major** (`0.2.0` → `1.0.0`): changes that break existing code.

A version can never be published twice, and a published Go tag must never be moved or reused. If a
release goes wrong after publishing, release the next patch version.

## 2. Prepare the release in a pull request

Set the new version and move the `[Unreleased]` entries of the SDK's `CHANGELOG.md` under a new
`## [X.Y.Z] - YYYY-MM-DD` heading.

| SDK        | Where the version lives                                     | Command                                         |
| ---------- | ----------------------------------------------------------- | ----------------------------------------------- |
| Python     | `sdks/python/pyproject.toml` and `uv.lock`                  | `cd sdks/python && uv version X.Y.Z && uv lock` |
| TypeScript | `sdks/typescript/package.json` and `src/version.ts` (equal) | Edit both files by hand                         |
| Go         | `const Version` in `sdks/go/version.go`                     | Edit the file by hand                           |

Check the SDK before merging:

```bash
make sdk-python-check       # Python
make sdk-typescript-check   # TypeScript
make sdk-go-check           # Go
```

Merge the pull request into `main`, then update your local `main`:

```bash
git checkout main && git pull
```

## 3. Publish the release

```bash
# Python → PyPI (templr)
gh release create sdks/python/vX.Y.Z --target main --title "Python SDK vX.Y.Z" --notes "See sdks/python/CHANGELOG.md"

# TypeScript → npm (@templr/sdk)
gh release create sdks/typescript/vX.Y.Z --target main --title "TypeScript SDK vX.Y.Z" --notes "See sdks/typescript/CHANGELOG.md"

# Go → Go module proxy (github.com/SebastianUrdaneguiBisalaya/templr/sdks/go)
gh release create sdks/go/vX.Y.Z --target main --title "Go SDK vX.Y.Z" --notes "See sdks/go/CHANGELOG.md"
```

## 4. Follow the workflow

```bash
gh run list --limit 3   # Every release starts the three release workflows; only the one of its SDK runs
gh run watch            # Follow a run until it finishes
```

Or open **Actions** on GitHub: **Release Python SDK**, **Release TypeScript SDK** or **Release Go SDK**.
The other two workflows show as _skipped_: they only run for tags of their own SDK.

If the `pypi` or `npm` environment requires a reviewer, approve the run: open it and choose
**Review deployments → Approve and deploy**.

## 5. Check the published version

```bash
# Python
pip index versions templr           # or open https://pypi.org/project/templr/

# TypeScript
npm view @templr/sdk version        # or open https://www.npmjs.com/package/@templr/sdk

# Go (pkg.go.dev shows it within minutes)
go list -m github.com/SebastianUrdaneguiBisalaya/templr/sdks/go@vX.Y.Z
```

## If a workflow fails

- **Before publishing** (version check, lint, tests or build): nothing was published. Fix the problem in a
  pull request, delete the release and its tag, then create the release again:

    ```bash
    gh release delete sdks/<sdk>/vX.Y.Z --cleanup-tag --yes
    ```

- **After publishing:** the version is out and cannot be replaced. Fix the problem and release the next
  patch version.
- **npm rejects the publish with an authentication error:** the trusted publisher of `@templr/sdk` may have expired
  (a new one must publish within 2 days). Add it again in the package settings on npmjs.com, then delete
  and recreate the release.
