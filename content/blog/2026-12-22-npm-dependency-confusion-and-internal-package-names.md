---
title: "npm dependency confusion and internal package names"
date: "2026-12-22"
tags:
  - npm
  - security
  - javascript
---

# npm dependency confusion and internal package names

> **Note:** This issue has been resolved. The package names, scopes and details below are examples, not the real ones. I've written it up for future reference, because the mistake is easy to make and easy to miss.

Our security scanner raised a Critical finding on one of our repositories: "Dependency Confusion: Organization scope in code". It was about an internal package with a scoped name, linked from a local folder, something like this:

```json
"dependencies": {
  "@team-a/sdk": "file:../sdk"
}
```

When I asked about it, the author said it wasn't a real package, it was just an alias for a local folder. That was half right, and the half that was wrong was the interesting part.

## What the name actually was

In a `package.json` dependency, the key and the value do different jobs:

- The value (the `file:` path) tells npm where to get the code. `file:`, `link:` and pnpm's `workspace:` protocols never touch a registry. If the folder is missing, the install fails.
- The key (the package name) is the name npm installs the package under, and the name the code imports. The team had chosen it, and nothing stopped them choosing a name that belonged to someone else on the public registry.

So at the time, npm installed the package from the local folder and the public registry was never involved. The risk was that the name was only safe as long as every install kept using the local protocol.

## When npm would have gone to a registry

npm would have looked the name up in a registry if:

1. The dependency had used a version range (for example `^2.16.0`) instead of a local protocol, the local package's version had stopped matching it, and someone had run `npm install`. With npm workspaces, a matching version links the local package, and one that doesn't match goes to the registry. `npm ci` would have been safer: it fails when the lockfile no longer matches `package.json`, instead of updating it.
2. Someone, or an AI coding agent, had run `npm install <name>` to "fix" a missing module.
3. Someone had copied the dependency into another project and swapped the `file:` path for a version.

Which registry npm uses depends on its config, which can be set per scope (`@<scope>:registry=...`). In our case no repository had a committed `.npmrc` that changed it, and CI installed from `registry.npmjs.org`, so these names would have resolved on public npm. I'd suggest checking your own config before you assume either way.

If anyone had published a package under that name, their code could have run during the install (if install scripts were allowed), and again when our code imported it. Either way it would have run with whatever credentials the machine or CI job had. CI jobs often have access to more than you'd want a stranger's code to reach.

`paths` aliases in `tsconfig.json` didn't have this problem, because npm never sees them.

## How far it went

One finding would have been easy to fix. I wanted to know if it was a pattern, so I read every `package.json` across all our repositories, and checked each scope against the public registry.

It was a pattern. Teams had used their own scopes to show which team owned a package.

The scanner rated it Critical, but it flagged the name pattern, not how npm resolved it. A `file:`, `link:` or `workspace:` link never falls back to a registry, so an unowned name wasn't exploitable while the link stayed in place. The real risk depended on how likely one of the mistakes above was, and what the job could reach if one happened. A few things stood out:

- **One scope belonged to an unrelated company** that published real packages under it.
- **One repository linked an internal package by version range** in an npm workspace. It worked because the local version happened to match. After a major version bump, the next `npm install` would have gone to the public registry, where the name was free.
- **A service template used its own scope**, so every service created from it copied the same unowned names.
- **Most other scopes already existed on npm** with owners we couldn't identify. The registry shows whether a scope exists and lists its public packages, but not who owns it.
- **A few unscoped workspace names** (`tsconfig`, `eslint-config-custom`, `app`) were real public packages owned by other people. They were safe while they used `workspace:`, but one change to a version range would have installed a stranger's package.

## Registering the scope wasn't the fix

While I was looking into this, a colleague registered the scope from the original finding on npm to protect it. It was a sensible quick fix, and it did stop someone else publishing under that name. But:

- It only worked for scopes that were still free. Ours were mostly taken already.
- It didn't help unscoped names, unless we published a placeholder package for each one.
- Each new team scope would have needed another registration, an owner, 2FA and a plan for when people leave.
- If the npm org belonged to one person's account, the protection depended on that account.

We already owned our company scope on npm. Using it for everything gave the same protection without registering a scope per team. The company org still needed looking after: admin accounts with 2FA, publish access only for people who needed it, and audit logging.

## What I'd suggest

These are the rules we moved to, and what I'd suggest for any repository with internal packages:

1. **Name internal packages `@company/<team>-<package>`**, for example `@company/team-a-sdk`. Nobody else can publish under a scope you own, and the team prefix keeps ownership visible in imports. npm only allows one scope level, so `@company/team-a/sdk` isn't possible. Record the owner in `CODEOWNERS` too.
2. **Link them with a local protocol**: `workspace:*` with pnpm, or `file:../<folder>` with npm. Never a version range.
3. **Set `"private": true`** in every local-only package (one used only inside its repository). This stops an accidental publish. It doesn't change how npm finds the package, so it isn't enough on its own.
4. **Don't install local-only packages by name** with `npm install <name>`.

```json
// sdk/package.json
{ "name": "@company/team-a-sdk", "private": true }

// a consumer's package.json
"dependencies": { "@company/team-a-sdk": "file:../sdk" }
```

## Stopping it coming back

Renaming fixed the problem we had. To stop it returning, I'd suggest these checks. They only read files, so they can run on every pull request before anything is installed, with no credentials. Installing first and checking afterwards would let a bad package run its install script before the check sees it.

1. **Package names.** Read every `package.json` and fail when an internal package is outside the company scope, a local-only package doesn't set `"private": true`, or a dependency on a package in the same repository uses a version range.
2. **Lockfile.** Read `package-lock.json` or `pnpm-lock.yaml` and fail if a local-only package resolves to a registry tarball instead of a local link. Checking that packages only come from `registry.npmjs.org` (for example with [lockfile-lint](https://github.com/lirantal/lockfile-lint), which reads npm and Yarn lockfiles but not pnpm) doesn't help here: a dependency confusion package is on `registry.npmjs.org` too.
3. **Public registry.** Look up any local-only name outside the company scope on `registry.npmjs.org` and fail if it exists. Keep a list of scopes you've confirmed you control, such as one a colleague registered to protect a name, so the check doesn't fail on those.

The name check alone would have caught the original finding in code review. The lockfile and registry checks catch the cases where `package.json` looks fine but the name resolves somewhere else.

To roll the checks out, put them in one reusable workflow and require it across the organisation, so teams can't drop it. Start in report-only mode, fix what it finds, then make it blocking.

For the installs themselves, use `npm ci` or `pnpm install --frozen-lockfile`, so CI fails on a lockfile that doesn't match `package.json` instead of quietly updating it. Where the build allows it, add `--ignore-scripts` in jobs that hold production credentials. That stops install scripts, but not code that runs when the job imports the package, so treat it as a backstop, not a fix. Owning the names is the fix.

## The takeaway

The lesson for me was that a dependency name isn't just a label for a folder. It's a claim on a name in a global namespace, and if you don't own that name, your safety depends on every future install using the local protocol. Use a scope you own and the problem goes away.
