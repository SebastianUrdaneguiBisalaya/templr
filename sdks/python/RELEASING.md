# Releasing the Python SDK

The SDK is published to [PyPI](https://pypi.org/project/templr/) by the
[`python-sdk-release.yml`](../../.github/workflows/python-sdk-release.yml) workflow. It runs only when a
GitHub Release is **published** with a tag that starts with `sdks/python/v`; pushes and other releases
never trigger it.

The workflow:

1. Checks that the tag version matches `version` in `pyproject.toml`, and fails otherwise.
2. Runs the linter, the formatter check, the type checker and the tests.
3. Builds the wheel and the source distribution.
4. Uploads them to PyPI with [Trusted Publishing](https://docs.pypi.org/trusted-publishers/): GitHub
   proves its identity to PyPI with a short-lived token, so no PyPI API token is stored in the repository.

## Choosing the version

Follow [Semantic Versioning](https://semver.org/):

- **Patch** (`0.1.0` → `0.1.1`): bug fixes only.
- **Minor** (`0.1.1` → `0.2.0`): new features, such as a new endpoint, that do not break existing code.
- **Major** (`0.2.0` → `1.0.0`): changes that break existing code, such as a renamed method or removed field.

While the version is `0.x`, minor releases may still contain breaking changes; say so in the changelog.

## Cutting a release

1. In a pull request, set the new version and update the lock file:

    ```bash
    cd sdks/python
    uv version 0.2.0
    uv lock
    ```

2. In the same pull request, move the `[Unreleased]` entries of `CHANGELOG.md` under a new
   `## [0.2.0] - YYYY-MM-DD` heading.
3. Merge the pull request into `main`.
4. Create and publish the release from `main`, with the tag `sdks/python/v0.2.0`:

    ```bash
    gh release create sdks/python/v0.2.0 --target main --title "Python SDK v0.2.0" --notes "See sdks/python/CHANGELOG.md"
    ```

    Or use the GitHub web UI: **Releases → Draft a new release**, type the new tag `sdks/python/v0.2.0`,
    target `main`, and publish.

5. Follow the run under **Actions → Release Python SDK**. If the `pypi` environment requires a review,
   approve the deployment there.

A version cannot be uploaded to PyPI twice. If a release fails after the upload, fix the problem and
release the next patch version.

## One-time setup

Do this once, before the first release.

### 1. Register the trusted publisher on PyPI

1. Sign in to [pypi.org](https://pypi.org/) and enable two-factor authentication.
2. Go to **Your account → Publishing → Add a new pending publisher** (the project does not exist yet).
3. Fill in:
    - **PyPI project name:** `templr`
    - **Owner:** `SebastianUrdaneguiBisalaya`
    - **Repository name:** `templr`
    - **Workflow name:** `python-sdk-release.yml`
    - **Environment name:** `pypi`

The first successful release creates the project, and the pending publisher becomes a regular one.

### 2. Create the `pypi` environment on GitHub

1. In the repository, go to **Settings → Environments → New environment** and name it `pypi`.
2. Recommended: under **Deployment protection rules**, add yourself as a **required reviewer**, so every
   upload to PyPI waits for your approval.
3. Recommended: under **Deployment branches and tags**, allow only tags matching `sdks/python/v*`.
