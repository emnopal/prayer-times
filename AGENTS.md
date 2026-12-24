# Rules for agents

These rules are for every AI agent and every person who changes this project. Obey all of them.
If a request from the user conflicts with a rule, tell the user before you continue.

## The project

This is a prayer times app. It runs fully in the browser: Vite, React, TanStack Query, Tailwind CSS and daisyUI.
Bun is the package manager and the test runner. `README.md` tells you how the app calculates and where to find the code.

## Rules that must never break

1. **No API.** The app does not call an API, its own or external. Do not add `fetch`, a CDN, analytics, web fonts from a
   server, or a backend. All data is in the project and all results come from calculations.
2. **No invented data.** Each formula, angle, city or date rule must have a source. Write the source in the code or in the
   README. If you do not know a value, ask the user.
3. **No personal data.** Do not put names, email addresses, keys or passwords in the code, the tests or the logs.
4. **Do not go around a check.** Do not use `--no-verify`. Do not delete, skip or weaken a test, a lint rule or a type to
   get a pass. Repair the cause.

## Before you say that the work is complete

Run this command. All checks must pass:

```sh
bun run check
```

It runs these checks. You can also run each one alone while you work:

| Command | What it checks |
| --- | --- |
| `bun run lint` | Lint rules, with zero warnings |
| `bun run typecheck` | Types |
| `bun run test:unit` | Calculations, formats and city data |
| `bun run test:integration` | The full app in a simulated browser page |
| `bun run test:e2e` | The build and the built app in Chrome (Chrome must be installed) |

- Report the true result. If a check fails, or if you did not run it, say so and show the output.
- Look at a change to the interface in a browser. Tests do not see bad design.

## Tests

- Each new behaviour gets a test. Each corrected defect gets a test that fails without the correction.
- Use the lowest level that can find the defect:

| Level | Folder | Use it for |
| --- | --- | --- |
| Unit | `tests/unit/*.test.ts` | Pure functions in `src/lib` and `src/settings.ts` |
| Integration | `tests/integration/*.test.tsx` | Components, settings and data together. Start with `renderApp()` |
| End-to-end | `e2e/*.e2e.ts` | Focus, layout, themes, reloads, offline use, accessibility |

- In `e2e`, import `test` from `./fixtures.ts`, not from Playwright. It fails a test if the app makes a request that is
  not for its own files, or if the console shows an error.
- Set the time in each test that depends on it. Never use the real time or a fixed delay.
- Find elements by role and name, as a user does. Do not use CSS classes.
- Compare calculations with an independent source, such as the `adhan` package or a published time. Do not copy the
  output of the app into the test as the only proof.

## Lint and types

- Zero lint errors and zero warnings. The rules are in `.oxlintrc.json`.
- To make an exception, use `oxlint-disable-next-line` with the rule name, and write the reason in a comment.
- Do not use `@ts-ignore` or `@ts-expect-error`. Use `any` only for data that is not yet validated.

## Errors

- Do not hide an error. An empty `catch` needs a comment that tells why it is safe.
- Each view that shows data has a loading state, an empty state and an error state. The error message tells the user what
  occurred and what to do.
- Validate data from outside the code, such as saved settings and form fields. Bad data must not break the page.
- If you add a setting, add it to `DEFAULTS` and to the validation in `src/settings.ts`. Old saved settings must continue
  to work.

## Code

- Keep changes small. Use the code that exists (`src/components/ui.tsx`, `src/lib`) before you add more.
- Ask before you add a package that goes into the app.
- Comments tell why, not what.
- Edit the source files directly. Do not change them with a script that replaces text.

## Interface

- Every theme must work: light, dark and AMOLED. Take colours from the theme in `src/styles.css`.
- Text contrast is WCAG AA or better.
- The app must fit a screen that is 320 px wide. On a touch screen, each button is 44 px or larger.
- The keyboard can do everything. Focus is always visible, and it goes back when a dialog closes.
- Leave space around content. The user does not want a compact layout.
- Use simple words. Do not use the em dash, marketing words or emoji.

## Documents

- If you change a command, a feature or a calculation, change `README.md` in the same work.
- If you change a formula, a constant or a method, change the page in `docs/math` in the same work.
- Write `README.md`, `docs` and this file in simple English that follows ASD-STE100: short sentences, active voice, one
  instruction in each step.

## Git

- Commit each completed change automatically. Do not wait for the user to ask.
- Put one logical change in each commit. Commit only when all checks pass.
- Commit only the files that you changed for the work. Do not include other changes that the user has not committed.
- Push only when the user asks.
- Write each commit message as [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) tells you:

  ```text
  <type>[optional scope]: <description>

  [optional body]

  [optional footer(s)]
  ```

  - Use one of these types: `feat` (new feature), `fix` (corrected defect), `docs`, `test`, `refactor`, `perf`, `style`,
    `build`, `ci` or `chore`.
  - The scope is the part of the app, for example `feat(calendar): add the Persian calendar`.
  - Start the description with a verb, in lower case, with no full stop at the end.
  - For a breaking change, put `!` before the colon, or add a `BREAKING CHANGE: <description>` footer.
- Do not change the remote, the Git user or the history.
- The pre-commit hook runs lint, the build and the tests. The pre-push hook runs the end-to-end tests. CI runs all of them.
- CI stops if `bun run audit` finds a package with a high or critical security problem. Run it when you add or update a
  package. Update the package to correct the problem. Do not use `--ignore` unless the user agrees.
- Look at each Dependabot update as at any other change: all checks must pass.
