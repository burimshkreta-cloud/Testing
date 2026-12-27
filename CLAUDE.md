# CLAUDE.md

This file provides guidance for AI assistants (Claude and others) working in this repository.

## Repository Overview

**Repository:** burimshkreta-cloud/Testing
**Project:** Website, online shop and kitchen system for Balkan Bäckerei & Grill Liana, Euskirchen.
**Stack:** Node.js 22.13+, Express 5, built-in SQLite (`node:sqlite`), plain HTML/CSS/JS modules without a build step.

---

## Repository Structure

```
Testing/
├── src/          # Server: app.js (routes), orders.js, schedule.js, settings.js, products.js, auth.js, events.js, db.js, seed.js
├── public/       # Pages, css/, js/ (shop, checkout, track, team), fonts/ (self-hosted)
├── tests/        # node:test, runs against a real server and temporary database
├── data/         # Database and uploaded photos (created at runtime, never committed)
└── Dockerfile
```

### Project rules

- Customer pages are German; staff pages are Albanian by default with a German switch (`public/js/team-i18n.js`, keep both in step).
- Money is integer cents. Slots are Berlin wall-clock strings, never `Date` objects.
- Order flow: `new → preparing → ready → (on_the_way) → completed`, or `cancelled`. Only `changeStatus` in `src/orders.js` moves an order.
- The server recomputes every price; the browser's total is only compared.
- Insert values into HTML only through the escaping `html` tag in `public/js/lib.js`.
- No third-party requests from the pages (GDPR and the content security policy).

---

## Development Workflow

### Branching Convention

- **Main branch:** `main` (or `master` — confirm once first commit is made)
- **Feature branches:** `feature/<short-description>`
- **Bug fixes:** `fix/<short-description>`
- **Claude-generated branches:** `claude/<description>-<session-id>`

Always branch from `main` and open a pull request to merge back. Never push directly to `main`.

### Commit Messages

Use clear, imperative-style commit messages:

```
Add user authentication module
Fix null pointer in payment handler
Update CLAUDE.md with project conventions
```

- Keep the subject line under 72 characters.
- Add a blank line followed by a body if more context is needed.
- Reference issue numbers where applicable: `Fixes #42`.

### Git Workflow

```bash
# Start a new feature
git checkout main
git pull origin main
git checkout -b feature/my-feature

# Stage and commit
git add <files>
git commit -m "Add my feature"

# Push and open a PR
git push -u origin feature/my-feature
```

---

## Code Conventions

> These are baseline conventions. Update this section once a language/framework is chosen.

### General

- Prefer readability over cleverness.
- Keep functions small and single-purpose.
- Write self-documenting code; add comments only where intent is non-obvious.
- Delete dead code rather than commenting it out.

### Naming

| Construct | Convention (example) |
|-----------|----------------------|
| Files | `kebab-case.ext` |
| Variables / functions | `camelCase` (JS/TS) or `snake_case` (Python) |
| Classes / types | `PascalCase` |
| Constants | `UPPER_SNAKE_CASE` |
| Private members | `_prefixedCamelCase` |

Adjust the table above to match the chosen language's community standards.

### Testing

- Place tests alongside source files **or** in a top-level `tests/` directory — pick one and be consistent.
- Name test files to mirror their source counterpart: `user.service.test.ts` tests `user.service.ts`.
- Every PR must include tests for new functionality and must not reduce overall coverage.
- Tests must pass locally before pushing.

### Error Handling

- Never silently swallow errors.
- Log errors with enough context to diagnose the problem.
- Validate inputs at system boundaries (user input, external APIs); trust internal code.

---

## Environment & Configuration

- Store secrets in environment variables, never in source code.
- Use a `.env.example` file to document required environment variables (without real values).
- Add `.env` to `.gitignore`.

---

## AI Assistant Instructions

When working in this repository:

1. **Read before writing.** Always read a file before editing it.
2. **Minimal changes.** Only modify what is directly required by the task. Avoid refactoring unrelated code.
3. **No unnecessary files.** Do not create files unless they are essential to the task.
4. **Security first.** Never introduce vulnerabilities (XSS, SQL injection, command injection, etc.). Fix any noticed immediately.
5. **Branch discipline.** All development goes on the branch specified in the task or conversation. Never push to `main` directly.
6. **Commit and push.** After completing a task, commit with a descriptive message and push to the correct branch.
7. **Update this file.** When the project gains a real stack, structure, or conventions, update `CLAUDE.md` to reflect the current state.

---

## Getting Started

```bash
npm install
cp .env.example .env   # set both passwords
npm run dev            # http://localhost:3000, staff at /team
npm test
```

---

## Links & Resources

- **Remote:** `burimshkreta-cloud/Testing` (hosted via local proxy)
- Update this section with links to relevant documentation, design docs, or issue trackers once the project is established.
