---
name: conventional-commit
description: >-
  Standardized Conventional Commits workflow and format specification (aligned with
  github/awesome-copilot conventional-commit). Mandatory for all agents before
  running `git commit`.
---

# Conventional Commit Skill

All repository commits MUST follow the [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/#specification) specification.

## Workflow

1. Run `git status` to review changed files.
2. Run `git diff` or `git diff --cached` to inspect all staged and unstaged changes.
3. Stage intended files explicitly with `git add <file>` (never leave stray temporary files).
4. Construct the commit message using the structured format below.
5. Commit with `git commit -m "type(scope): description"` (and optional body/footer).

## Commit Message Structure

```xml
<commit-message>
	<type>feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert</type>
	<scope>(optional)</scope>
	<description>A short, imperative summary of the change</description>
	<body>(optional: more detailed explanation)</body>
	<footer>(optional: e.g. BREAKING CHANGE: details, or issue references)</footer>
</commit-message>
```

## Validation Rules

- **Type**: Must be one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, or `revert`.
- **Scope**: Optional, lowercase noun/area in parentheses (e.g. `ui`, `mobile`, `docs`, `build`), recommended for clarity.
- **Description**: Required. Concise summary in imperative mood (e.g., `add`, `fix`, `refactor`, `update` — not `added`/`fixed`), no trailing period.
- **Breaking changes**: Append `!` after type/scope (e.g., `feat(api)!: ...`) and/or include `BREAKING CHANGE:` in the footer.
- **Identity**: Repository `.git/config` uses `Arisa765 <arisa765@163.com>`; do NOT add `Co-authored-by` trailers.

## Examples

- `feat(parser): add ability to parse arrays`
- `fix(ui): correct button alignment`
- `docs: update README with usage instructions`
- `refactor(ui): simplify homepage layout and mobile typography`
- `chore: update dependencies`
- `feat!: send email on registration`
