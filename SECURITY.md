# Security Policy

The security of Templr and of the people who use it matters. This document explains which versions
receive security fixes, how to report a vulnerability and how to run a self-hosted instance safely.

## Supported versions

| Component                                          | Supported                               |
| -------------------------------------------------- | --------------------------------------- |
| Templr app (this repository, except `sdks/`)       | The latest version on `main`            |
| SDKs (`sdks/typescript`, `sdks/python`, `sdks/go`) | The latest released version of each SDK |

Security fixes are not backported to older versions. If you self-host Templr, keep your instance up to
date (see [Update](README.md#update)).

## Reporting a vulnerability

**Do not report security vulnerabilities through public issues, pull requests or discussions.**

Report them privately through GitHub:

1. Open the [Security tab](https://github.com/SebastianUrdaneguiBisalaya/templr/security) of the
   repository.
2. Click **Report a vulnerability** and fill in the form.

If you cannot use that form, contact the maintainer,
[@SebastianUrdaneguiBisalaya](https://github.com/SebastianUrdaneguiBisalaya), through GitHub and ask
for a private channel, without including any details of the vulnerability.

Please include as much of the following as you can:

- the type of issue (for example broken access control, injection, cross-site scripting, leaked
  secrets);
- the affected component, file, endpoint or SDK, and the version or commit;
- the steps to reproduce it, and a proof of concept if you have one;
- the impact: what an attacker could do with it;
- any setup the issue depends on (Docker, external PostgreSQL, storage provider...).

## What to expect

- We aim to acknowledge your report within **3 business days**.
- We will confirm whether the issue is accepted, keep you informed of the progress and tell you when
  it is fixed.
- We aim to fix confirmed vulnerabilities within **90 days**, faster for critical ones.
- Once a fix is available, we publish a security advisory. With your permission, we credit you for the
  discovery.

Please give us a reasonable time to fix the issue before disclosing it publicly, and coordinate the
disclosure date with us.

## Scope

In scope:

- the Templr app: authentication, sessions, workspaces and roles, the REST API and API keys, template
  rendering, HTML blocks and imports, image uploads, and the platform emails;
- the official SDKs in `sdks/`;
- the Docker images and Compose files of this repository.

Out of scope:

- vulnerabilities of a self-hosted instance caused by its own configuration (for example weak secrets,
  an exposed database or a misconfigured bucket);
- vulnerabilities of third-party services or dependencies that do not affect Templr (report them to
  their maintainers);
- denial of service through traffic volume, spam, and social engineering or physical attacks;
- reports from automated scanners without a demonstrated impact.

## Safe harbor

We will not take legal action against people who, in good faith, look for and report vulnerabilities
following this policy: who test only against instances they own or are allowed to test, avoid
privacy violations, data destruction and service disruption, do not access or keep more data than
needed to show the issue, and give us time to fix it before any disclosure.

## Running a self-hosted instance safely

A self-hosted instance is only as secure as its setup. When you run Templr:

- **Use HTTPS** in front of the app, and set `BETTER_AUTH_URL` to its public `https://` URL.
- **Generate a strong `BETTER_AUTH_SECRET`** (for example `openssl rand -base64 32`), keep it private
  and never reuse it across instances.
- **Keep `.env` out of version control** and restrict who can read it: it holds the database, auth,
  email and storage credentials.
- **Do not expose PostgreSQL** to the internet. The bundled database is only reachable inside the
  Docker network; change its default password (`POSTGRES_PASSWORD`).
- **Storage bucket**: allow public reads of the uploaded objects only (email clients load them without
  credentials), never public listing or writes, and allow CORS `POST` from your instance's origin
  only. Use credentials limited to that bucket.
- **REST API**: leave `API_CORS_ORIGINS` empty unless browsers must call the API, and then list exact
  origins instead of `*`. Give API keys the `read` scope unless they need `write`, set an expiration,
  and revoke keys you no longer use. Templr stores only hashes of API keys, so a key is shown once.
- **Members and roles**: give each member the lowest role that fits (`viewer` for read only), and
  remove members who no longer need access. Review the audit log for unexpected changes.
- **Keep Templr and its images up to date**, and back up the database regularly.
