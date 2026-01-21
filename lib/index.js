/**
 * changelog-gen - Generate changelogs from git commits
 *
 * Supports conventional commit format:
 * - feat: New feature (MINOR version bump)
 * - fix: Bug fix (PATCH version bump)
 * - docs: Documentation
 * - style: Formatting
 * - refactor: Code restructuring
 * - perf: Performance improvements
 * - test: Tests
 * - chore: Maintenance
 * - BREAKING CHANGE: Breaking changes (MAJOR version bump)
 */

const { execSync } = require('child_process');

/**
 * Commit type configuration
 */
const COMMIT_TYPES = {
  feat: { title: 'Features', emoji: '✨', bump: 'minor' },
  fix: { title: 'Bug Fixes', emoji: '🐛', bump: 'patch' },
  docs: { title: 'Documentation', emoji: '📚', bump: null },
  style: { title: 'Styles', emoji: '💄', bump: null },
  refactor: { title: 'Code Refactoring', emoji: '♻️', bump: null },
  perf: { title: 'Performance', emoji: '⚡', bump: 'patch' },
  test: { title: 'Tests', emoji: '✅', bump: null },
  build: { title: 'Build System', emoji: '📦', bump: null },
  ci: { title: 'CI/CD', emoji: '👷', bump: null },
  chore: { title: 'Chores', emoji: '🔧', bump: null },
  revert: { title: 'Reverts', emoji: '⏪', bump: 'patch' }
};

/**
 * Execute git command
 * @param {string} cmd - Git command
 * @param {string} cwd - Working directory
 * @returns {string} Output
 */
function git(cmd, cwd = process.cwd()) {
  try {
    return execSync(`git ${cmd}`, {
      cwd,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    }).trim();
  } catch (error) {
    return '';
  }
}

/**
 * Parse a conventional commit message
 * @param {string} message - Commit message
 * @returns {object} Parsed commit
 */
function parseCommitMessage(message) {
  // Pattern: type(scope): subject
  const pattern = /^(\w+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;
  const match = message.match(pattern);

  if (!match) {
    return {
      type: 'other',
      scope: null,
      breaking: false,
      subject: message,
      raw: message
    };
  }

  const [, type, scope, breaking, subject] = match;

  return {
    type: type.toLowerCase(),
    scope: scope || null,
    breaking: !!breaking || message.includes('BREAKING CHANGE'),
    subject: subject.trim(),
    raw: message
  };
}

/**
 * Get commits from git log
 * @param {object} options - Options
 * @returns {object[]} Array of parsed commits
 */
function getCommits(options = {}) {
  const { dir = process.cwd(), from, to = 'HEAD', limit } = options;

  let range = to;
  if (from) {
    range = `${from}..${to}`;
  }

  let cmd = `log ${range} --pretty=format:"%H|%an|%ae|%at|%s|%b<<<END>>>"`;
  if (limit) {
    cmd += ` -n ${limit}`;
  }

  const output = git(cmd, dir);
  if (!output) return [];

  const commits = output.split('<<<END>>>').filter(Boolean).map(entry => {
    const lines = entry.trim().split('|');
    if (lines.length < 5) return null;

    const [hash, author, email, timestamp, subject, ...bodyParts] = lines;
    const body = bodyParts.join('|').trim();
    const date = new Date(parseInt(timestamp) * 1000);
    const parsed = parseCommitMessage(subject);

    // Check body for breaking changes
    if (body.includes('BREAKING CHANGE') || body.includes('BREAKING-CHANGE')) {
      parsed.breaking = true;
    }

    return {
      hash,
      shortHash: hash.substring(0, 7),
      author,
      email,
      date,
      ...parsed,
      body
    };
  }).filter(Boolean);

  return commits;
}

/**
 * Group commits by type
 * @param {object[]} commits - Array of commits
 * @returns {object} Grouped commits
 */
function groupCommits(commits) {
  const groups = {};
  const breaking = [];

  for (const commit of commits) {
    if (commit.breaking) {
      breaking.push(commit);
    }

    const type = commit.type;
    if (!groups[type]) {
      groups[type] = [];
    }
    groups[type].push(commit);
  }

  return { groups, breaking };
}

/**
 * Calculate recommended version bump
 * @param {object[]} commits - Array of commits
 * @param {string} currentVersion - Current version (e.g., "1.2.3")
 * @returns {object} Version info
 */
function calculateVersionBump(commits, currentVersion = '0.0.0') {
  const parts = currentVersion.replace(/^v/, '').split('.').map(Number);
  let [major, minor, patch] = parts;

  let bump = null;
  let hasBreaking = false;
  let hasFeature = false;
  let hasFix = false;

  for (const commit of commits) {
    if (commit.breaking) {
      hasBreaking = true;
    }
    if (commit.type === 'feat') {
      hasFeature = true;
    }
    if (commit.type === 'fix' || commit.type === 'perf' || commit.type === 'revert') {
      hasFix = true;
    }
  }

  if (hasBreaking) {
    bump = 'major';
    major++;
    minor = 0;
    patch = 0;
  } else if (hasFeature) {
    bump = 'minor';
    minor++;
    patch = 0;
  } else if (hasFix) {
    bump = 'patch';
    patch++;
  }

  return {
    current: currentVersion,
    bump,
    next: bump ? `${major}.${minor}.${patch}` : currentVersion,
    hasBreaking,
    hasFeature,
    hasFix
  };
}

/**
 * Generate changelog markdown
 * @param {object[]} commits - Array of commits
 * @param {object} options - Options
 * @returns {string} Markdown changelog
 */
function generateChangelog(commits, options = {}) {
  const {
    version,
    date = new Date(),
    repoUrl,
    includeHash = true,
    includeAuthor = false,
    emoji = true
  } = options;

  const { groups, breaking } = groupCommits(commits);
  const lines = [];

  // Header
  const dateStr = date.toISOString().split('T')[0];
  if (version) {
    lines.push(`## [${version}] - ${dateStr}`);
  } else {
    lines.push(`## ${dateStr}`);
  }
  lines.push('');

  // Breaking changes
  if (breaking.length > 0) {
    lines.push('### ⚠️ BREAKING CHANGES');
    lines.push('');
    for (const commit of breaking) {
      lines.push(formatCommitLine(commit, { repoUrl, includeHash, includeAuthor, emoji: false }));
    }
    lines.push('');
  }

  // Regular sections
  const typeOrder = ['feat', 'fix', 'perf', 'refactor', 'docs', 'style', 'test', 'build', 'ci', 'chore', 'revert', 'other'];

  for (const type of typeOrder) {
    if (!groups[type] || groups[type].length === 0) continue;

    const config = COMMIT_TYPES[type] || { title: 'Other Changes', emoji: '📝' };
    const emojiPrefix = emoji ? `${config.emoji} ` : '';
    lines.push(`### ${emojiPrefix}${config.title}`);
    lines.push('');

    for (const commit of groups[type]) {
      lines.push(formatCommitLine(commit, { repoUrl, includeHash, includeAuthor, emoji }));
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format a single commit line
 * @param {object} commit - Commit object
 * @param {object} options - Formatting options
 * @returns {string} Formatted line
 */
function formatCommitLine(commit, options = {}) {
  const { repoUrl, includeHash, includeAuthor } = options;

  let line = '- ';

  // Scope
  if (commit.scope) {
    line += `**${commit.scope}:** `;
  }

  // Subject
  line += commit.subject;

  // Hash link
  if (includeHash) {
    if (repoUrl) {
      line += ` ([${commit.shortHash}](${repoUrl}/commit/${commit.hash}))`;
    } else {
      line += ` (${commit.shortHash})`;
    }
  }

  // Author
  if (includeAuthor) {
    line += ` by @${commit.author}`;
  }

  return line;
}

/**
 * Get all tags from repository
 * @param {string} dir - Repository directory
 * @returns {string[]} Array of tags
 */
function getTags(dir = process.cwd()) {
  const output = git('tag --list --sort=-version:refname', dir);
  return output ? output.split('\n').filter(Boolean) : [];
}

/**
 * Get the latest tag
 * @param {string} dir - Repository directory
 * @returns {string|null} Latest tag or null
 */
function getLatestTag(dir = process.cwd()) {
  const tags = getTags(dir);
  return tags[0] || null;
}

/**
 * Generate full changelog for all versions
 * @param {object} options - Options
 * @returns {string} Full changelog
 */
function generateFullChangelog(options = {}) {
  const { dir = process.cwd(), repoUrl } = options;

  const tags = getTags(dir);
  const sections = [];

  // Header
  sections.push('# Changelog');
  sections.push('');
  sections.push('All notable changes to this project will be documented in this file.');
  sections.push('');

  if (tags.length === 0) {
    // No tags, get all commits
    const commits = getCommits({ dir });
    if (commits.length > 0) {
      sections.push(generateChangelog(commits, { repoUrl, ...options }));
    }
  } else {
    // Generate changelog for each tag range
    for (let i = 0; i < tags.length; i++) {
      const to = tags[i];
      const from = tags[i + 1] || null;

      const commits = getCommits({ dir, from, to });
      if (commits.length > 0) {
        // Get tag date
        const tagDate = git(`log -1 --format=%ai ${to}`, dir);
        const date = tagDate ? new Date(tagDate) : new Date();

        sections.push(generateChangelog(commits, {
          version: to,
          date,
          repoUrl,
          ...options
        }));
      }
    }

    // Unreleased changes since last tag
    const unreleasedCommits = getCommits({ dir, from: tags[0], to: 'HEAD' });
    if (unreleasedCommits.length > 0) {
      sections.unshift(generateChangelog(unreleasedCommits, {
        version: 'Unreleased',
        repoUrl,
        ...options
      }));
    }
  }

  return sections.join('\n');
}

module.exports = {
  COMMIT_TYPES,
  parseCommitMessage,
  getCommits,
  groupCommits,
  calculateVersionBump,
  generateChangelog,
  generateFullChangelog,
  getTags,
  getLatestTag
};
