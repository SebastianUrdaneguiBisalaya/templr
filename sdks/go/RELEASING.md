# Releasing the Go SDK

Go has no package registry: a version of the module is a Git tag. The module lives in the `sdks/go`
subdirectory, so Go requires its tags to be prefixed with that path: version `v0.2.0` is the tag
`sdks/go/v0.2.0`.

The [`go-sdk-release.yml`](../../.github/workflows/go-sdk-release.yml) workflow runs only when a GitHub
Release is **published** with a tag that starts with `sdks/go/v`; pushes and other releases never
trigger it. It:

1. Checks that the tag version matches `Version` in `version.go`, and fails otherwise.
2. Runs `gofmt`, `go vet`, staticcheck and the tests on the minimum Go version (1.25) and the latest one.
3. Asks the [Go module proxy](https://proxy.golang.org) to fetch the new version, so `go get` finds it
   right away and it shows up on [pkg.go.dev](https://pkg.go.dev/github.com/SebastianUrdaneguiBisalaya/templr/sdks/go)
   within minutes.

No setup or secret is needed: the proxy reads public tags from GitHub.

## Choosing the version

Follow [Semantic Versioning](https://semver.org/):

- **Patch** (`0.1.0` → `0.1.1`): bug fixes only.
- **Minor** (`0.1.1` → `0.2.0`): new features, such as a new endpoint, that do not break existing code.
- **Major** (`0.2.0` → `1.0.0`): changes that break existing code, such as a renamed method or removed field.

While the version is `0.x`, minor releases may still contain breaking changes; say so in the changelog.

From `v2.0.0` on, Go requires the major version in the module path: `go.mod` must declare
`github.com/SebastianUrdaneguiBisalaya/templr/sdks/go/v2`, and users import that path.

## Cutting a release

1. In a pull request, set the new version in `version.go` and move the `[Unreleased]` entries of
   `CHANGELOG.md` under a new `## [0.2.0] - YYYY-MM-DD` heading.
2. Merge the pull request into `main`.
3. Create and publish the release from `main`, with the tag `sdks/go/v0.2.0`:

    ```bash
    gh release create sdks/go/v0.2.0 --target main --title "Go SDK v0.2.0" --notes "See sdks/go/CHANGELOG.md"
    ```

    Or use the GitHub web UI: **Releases → Draft a new release**, type the new tag `sdks/go/v0.2.0`, target
    `main`, and publish.

4. Follow the run under **Actions → Release Go SDK**.

## If something goes wrong

Once the proxy has fetched a version, it keeps that code forever, even if the tag is moved or deleted.
Never move or reuse a published tag. If a release is broken:

1. Release a fixed patch version.
2. Optionally, retract the broken one by adding a `retract` directive to `go.mod` in that fix, e.g.
   `retract v0.2.0 // Render ignores Draft`. `go get` then skips it and warns its users.
