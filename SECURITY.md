# Security

## Reporting a problem

Email hello@ethanadams.dev with what you found and how to reproduce it.
Please do not open a public issue for a security problem. I aim to reply
within a week.

## Scope

Homesteader is a static site with no backend, accounts, or user data. The
code on `main` and the live site at https://homesteader.ethanadams.dev are
in scope.

## What is in place

- Security headers, including a Content Security Policy, set in `vercel.json`.
- Dependabot for npm packages and GitHub Actions.
- CodeQL analysis on pushes to `main`, on pull requests, and weekly.
- A gitleaks scan of the full git history in CI.
