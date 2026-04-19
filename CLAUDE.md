# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

CLI tool (`ado-gh-bridge`) that mirrors Azure DevOps commit activity into a GitHub "shadow" repository as empty commits, preserving contribution dates. This lets ADO-based work appear on a GitHub contribution graph.

## Commands

- **Build:** `npm run build` (runs `tsc`)
- **Run:** `npm start` or `node dist/index.js`
- **Run without build:** `npx ts-node --esm src/index.ts`
- **No test suite configured** — `npm test` is a placeholder

## Architecture

Four source files in `src/`, all TypeScript with ESM modules (`"type": "module"` in package.json, `nodenext` module resolution):

- **`index.ts`** — CLI entry point using `commander`. Two commands:
  - `init` — interactive prompts (via `inquirer`) to configure ADO org, PAT, project, branch, author, email, repos, and local GitHub repo path
  - `sync` — fetches commits from ADO repos since last sync, filters by author/email, creates backdated empty commits in the shadow repo, pushes to GitHub
- **`ado.ts`** — `AdoClient` class wrapping `azure-devops-node-api`. Fetches commits from ADO Git repos with optional server-side author name filtering and branch filtering. Uses a local `GitCommitRef` interface because deep ESM imports from the ADO SDK fail.
- **`git.ts`** — `GitClient` class wrapping `simple-git`. Creates empty commits with `GIT_AUTHOR_DATE`/`GIT_COMMITTER_DATE` set to the original ADO commit date.
- **`config.ts`** — Persistent config via `conf` package (stored in OS config directory under `ado-gh-bridge`). Schema includes ADO credentials, project/repo settings, and `lastSyncDate` for incremental sync.

## Key Details

- The binary is registered as `ado-gh-bridge` in package.json `bin`
- Commit filtering: if `adoAuthorName` is set, server-side filtering is trusted; otherwise falls back to client-side email matching
- The `--reset` flag on `sync` sets `lastSyncDate` to epoch to re-sync all history
- Config is managed by the `conf` library (not `.env` files), persisted to the OS config directory
