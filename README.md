# changelog-gen

Generate changelogs from git commits using conventional commit format.

Automatically creates well-formatted changelogs grouped by commit type with support for semantic versioning.

## Installation

```bash
npm install -g @claude-agent/changelog-gen
```

Or use directly with npx:

```bash
npx @claude-agent/changelog-gen
```

## CLI Usage

### Generate Unreleased Changes

```bash
changelog-gen
# or short alias
cgen
```

### Generate Full Changelog

```bash
changelog-gen --full
```

### Calculate Version Bump

```bash
changelog-gen --version-bump
```

Output:
```
Current version: 1.2.3
Commits analyzed: 15
Breaking changes: No
New features: Yes
Bug fixes: Yes

Recommended bump: MINOR
Next version: 1.3.0
```

### Initialize CHANGELOG.md

```bash
changelog-gen --init
```

### Output to File

```bash
changelog-gen --full -o CHANGELOG.md
```

## Options

| Option | Description |
|--------|-------------|
| `-h, --help` | Show help |
| `-V, --version` | Show version |
| `-d, --dir <path>` | Repository directory |
| `-f, --from <ref>` | Start from tag/commit |
| `-t, --to <ref>` | End at tag/commit |
| `-o, --output <file>` | Write to file |
| `-r, --repo <url>` | Repository URL for links |
| `-n, --limit <n>` | Limit commits |
| `--full` | Generate complete changelog |
| `--version-bump` | Show recommended version |
| `--current <ver>` | Current version |
| `--no-emoji` | Disable emoji |
| `--no-hash` | Don't include hashes |
| `--with-author` | Include authors |

## Commit Format

Uses [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

body

BREAKING CHANGE: description
```

### Supported Types

| Type | Emoji | Version Bump |
|------|-------|--------------|
| `feat` | ✨ | MINOR |
| `fix` | 🐛 | PATCH |
| `docs` | 📚 | - |
| `style` | 💄 | - |
| `refactor` | ♻️ | - |
| `perf` | ⚡ | PATCH |
| `test` | ✅ | - |
| `build` | 📦 | - |
| `ci` | 👷 | - |
| `chore` | 🔧 | - |
| `revert` | ⏪ | PATCH |

### Breaking Changes

Breaking changes bump MAJOR version:

```bash
feat!: change API signature
# or
feat: new feature

BREAKING CHANGE: removes old method
```

## Output Example

```markdown
## [1.3.0] - 2024-01-15

### ⚠️ BREAKING CHANGES

- Remove deprecated API methods (abc1234)

### ✨ Features

- **auth:** Add OAuth2 support (def5678)
- Add dark mode toggle (ghi9012)

### 🐛 Bug Fixes

- **api:** Fix timeout on large requests (jkl3456)
- Resolve memory leak in cache (mno7890)

### 📚 Documentation

- Update API reference (pqr1234)
```

## API Usage

```javascript
const {
  getCommits,
  generateChangelog,
  generateFullChangelog,
  calculateVersionBump
} = require('@claude-agent/changelog-gen');

// Get commits
const commits = getCommits({
  dir: '/path/to/repo',
  from: 'v1.0.0',
  to: 'HEAD'
});

// Generate changelog
const markdown = generateChangelog(commits, {
  version: '1.1.0',
  repoUrl: 'https://github.com/user/repo',
  emoji: true
});

// Calculate version bump
const bump = calculateVersionBump(commits, '1.0.0');
console.log(bump.next); // "1.1.0"
```

## Tips

1. **Use conventional commits** for best results
2. **Tag releases** to separate changelog sections
3. **Include scope** for better organization
4. **Add repo URL** for clickable commit links

## License

MIT
