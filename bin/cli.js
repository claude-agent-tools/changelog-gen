#!/usr/bin/env node

/**
 * changelog-gen CLI - Generate changelogs from git commits
 */

const {
  getCommits,
  generateChangelog,
  generateFullChangelog,
  calculateVersionBump,
  getTags,
  getLatestTag
} = require('../lib/index.js');
const fs = require('fs');
const path = require('path');

const VERSION = '1.0.0';

function printUsage() {
  console.log(`
changelog-gen v${VERSION}
Generate changelogs from git commits using conventional commit format

Usage:
  changelog-gen                      Generate changelog for unreleased changes
  changelog-gen --full               Generate full changelog for all versions
  changelog-gen --version-bump       Calculate recommended version bump
  changelog-gen --from <tag/hash>    Generate from specific point
  changelog-gen --init               Create initial CHANGELOG.md

Options:
  -h, --help           Show this help message
  -V, --version        Show version number
  -d, --dir <path>     Repository directory (default: current)
  -f, --from <ref>     Start from tag/commit
  -t, --to <ref>       End at tag/commit (default: HEAD)
  -o, --output <file>  Write to file instead of stdout
  -r, --repo <url>     Repository URL for commit links
  --full               Generate complete changelog
  --version-bump       Show recommended version bump
  --current <ver>      Current version for bump calculation
  --no-emoji           Disable emoji in output
  --no-hash            Don't include commit hashes
  --with-author        Include author names
  -n, --limit <n>      Limit number of commits

Commit Types (Conventional Commits):
  feat:     ✨ New feature (bumps MINOR)
  fix:      🐛 Bug fix (bumps PATCH)
  docs:     📚 Documentation
  style:    💄 Formatting
  refactor: ♻️  Code restructuring
  perf:     ⚡ Performance (bumps PATCH)
  test:     ✅ Tests
  build:    📦 Build system
  ci:       👷 CI/CD
  chore:    🔧 Maintenance

Examples:
  changelog-gen                          # Unreleased changes
  changelog-gen --full                   # Full changelog
  changelog-gen --from v1.0.0            # Since v1.0.0
  changelog-gen --version-bump           # Recommended version
  changelog-gen -o CHANGELOG.md --full   # Write to file
  cgen --repo https://github.com/user/repo  # With commit links
`);
}

function main() {
  const args = process.argv.slice(2);

  if (args.includes('-h') || args.includes('--help')) {
    printUsage();
    process.exit(0);
  }

  if (args.includes('-V') || args.includes('--version')) {
    console.log(VERSION);
    process.exit(0);
  }

  // Parse options
  const options = {
    dir: process.cwd(),
    emoji: true,
    includeHash: true,
    includeAuthor: false
  };
  let mode = 'unreleased';
  let outputFile = null;
  let currentVersion = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-d' || arg === '--dir') {
      options.dir = args[++i];
    } else if (arg === '-f' || arg === '--from') {
      options.from = args[++i];
    } else if (arg === '-t' || arg === '--to') {
      options.to = args[++i];
    } else if (arg === '-o' || arg === '--output') {
      outputFile = args[++i];
    } else if (arg === '-r' || arg === '--repo') {
      options.repoUrl = args[++i];
    } else if (arg === '-n' || arg === '--limit') {
      options.limit = parseInt(args[++i]);
    } else if (arg === '--full') {
      mode = 'full';
    } else if (arg === '--version-bump') {
      mode = 'bump';
    } else if (arg === '--current') {
      currentVersion = args[++i];
    } else if (arg === '--init') {
      mode = 'init';
    } else if (arg === '--no-emoji') {
      options.emoji = false;
    } else if (arg === '--no-hash') {
      options.includeHash = false;
    } else if (arg === '--with-author') {
      options.includeAuthor = true;
    }
  }

  try {
    let output;

    switch (mode) {
      case 'full':
        output = generateFullChangelog(options);
        break;

      case 'bump': {
        // Get unreleased commits
        const latestTag = getLatestTag(options.dir);
        const commits = getCommits({
          dir: options.dir,
          from: latestTag,
          to: 'HEAD'
        });

        if (commits.length === 0) {
          console.log('No commits found since last tag.');
          process.exit(0);
        }

        const version = currentVersion || latestTag || '0.0.0';
        const bump = calculateVersionBump(commits, version);

        console.log(`Current version: ${bump.current}`);
        console.log(`Commits analyzed: ${commits.length}`);
        console.log(`Breaking changes: ${bump.hasBreaking ? 'Yes' : 'No'}`);
        console.log(`New features: ${bump.hasFeature ? 'Yes' : 'No'}`);
        console.log(`Bug fixes: ${bump.hasFix ? 'Yes' : 'No'}`);
        console.log('');
        if (bump.bump) {
          console.log(`Recommended bump: ${bump.bump.toUpperCase()}`);
          console.log(`Next version: ${bump.next}`);
        } else {
          console.log('No version bump required (only docs/chores/etc.)');
        }
        process.exit(0);
      }

      case 'init': {
        const changelogPath = path.join(options.dir, 'CHANGELOG.md');
        if (fs.existsSync(changelogPath)) {
          console.error('CHANGELOG.md already exists. Use --full to regenerate.');
          process.exit(1);
        }
        output = generateFullChangelog(options);
        fs.writeFileSync(changelogPath, output);
        console.log('Created CHANGELOG.md');
        process.exit(0);
      }

      case 'unreleased':
      default: {
        // Get unreleased commits
        if (!options.from) {
          options.from = getLatestTag(options.dir);
        }

        const commits = getCommits(options);

        if (commits.length === 0) {
          console.log('No commits found.');
          process.exit(0);
        }

        output = generateChangelog(commits, options);
        break;
      }
    }

    // Output
    if (outputFile) {
      fs.writeFileSync(outputFile, output);
      console.log(`Changelog written to ${outputFile}`);
    } else {
      console.log(output);
    }

  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

main();
