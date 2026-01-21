/**
 * Tests for changelog-gen
 */

const {
  COMMIT_TYPES,
  parseCommitMessage,
  getCommits,
  groupCommits,
  calculateVersionBump,
  generateChangelog,
  getTags,
  getLatestTag
} = require('../lib/index.js');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    failed++;
    console.log(`  ✗ ${message}`);
  }
}

function assertEqual(actual, expected, message) {
  const isEqual = JSON.stringify(actual) === JSON.stringify(expected);
  if (isEqual) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    failed++;
    console.log(`  ✗ ${message}`);
    console.log(`    Expected: ${JSON.stringify(expected)}`);
    console.log(`    Actual:   ${JSON.stringify(actual)}`);
  }
}

const testDir = '/agent-workspace';

console.log('\n=== changelog-gen tests ===\n');

// Test: COMMIT_TYPES
console.log('COMMIT_TYPES:');
{
  assert(COMMIT_TYPES.feat !== undefined, 'has feat type');
  assert(COMMIT_TYPES.fix !== undefined, 'has fix type');
  assert(COMMIT_TYPES.feat.bump === 'minor', 'feat bumps minor');
  assert(COMMIT_TYPES.fix.bump === 'patch', 'fix bumps patch');
  assert(COMMIT_TYPES.docs.bump === null, 'docs has no bump');
}

// Test: parseCommitMessage
console.log('\nparseCommitMessage():');
{
  const feat = parseCommitMessage('feat: add new feature');
  assertEqual(feat.type, 'feat', 'parses feat type');
  assertEqual(feat.subject, 'add new feature', 'parses subject');
  assertEqual(feat.scope, null, 'no scope when not provided');

  const scoped = parseCommitMessage('fix(api): resolve timeout issue');
  assertEqual(scoped.type, 'fix', 'parses fix type');
  assertEqual(scoped.scope, 'api', 'parses scope');
  assertEqual(scoped.subject, 'resolve timeout issue', 'parses scoped subject');

  const breaking = parseCommitMessage('feat!: breaking change');
  assert(breaking.breaking === true, 'detects breaking change indicator');

  const other = parseCommitMessage('random commit message');
  assertEqual(other.type, 'other', 'non-conventional becomes other');
}

// Test: getCommits
console.log('\ngetCommits():');
{
  const commits = getCommits({ dir: testDir, limit: 5 });
  assert(Array.isArray(commits), 'returns array');
  assert(commits.length <= 5, 'respects limit');
  if (commits.length > 0) {
    const commit = commits[0];
    assert(typeof commit.hash === 'string', 'commit has hash');
    assert(typeof commit.shortHash === 'string', 'commit has shortHash');
    assert(commit.shortHash.length === 7, 'shortHash is 7 chars');
    assert(typeof commit.author === 'string', 'commit has author');
    assert(commit.date instanceof Date, 'commit has date');
    assert(typeof commit.type === 'string', 'commit has type');
    assert(typeof commit.subject === 'string', 'commit has subject');
  }
}

// Test: groupCommits
console.log('\ngroupCommits():');
{
  const mockCommits = [
    { type: 'feat', subject: 'add feature 1', breaking: false },
    { type: 'feat', subject: 'add feature 2', breaking: false },
    { type: 'fix', subject: 'fix bug', breaking: false },
    { type: 'feat', subject: 'breaking feature', breaking: true }
  ];
  const { groups, breaking } = groupCommits(mockCommits);

  assertEqual(groups.feat.length, 3, 'groups feat commits');
  assertEqual(groups.fix.length, 1, 'groups fix commits');
  assertEqual(breaking.length, 1, 'identifies breaking commits');
}

// Test: calculateVersionBump
console.log('\ncalculateVersionBump():');
{
  const patchCommits = [{ type: 'fix', breaking: false }];
  const patch = calculateVersionBump(patchCommits, '1.0.0');
  assertEqual(patch.bump, 'patch', 'fix causes patch bump');
  assertEqual(patch.next, '1.0.1', 'calculates patch version');

  const minorCommits = [{ type: 'feat', breaking: false }];
  const minor = calculateVersionBump(minorCommits, '1.0.0');
  assertEqual(minor.bump, 'minor', 'feat causes minor bump');
  assertEqual(minor.next, '1.1.0', 'calculates minor version');

  const majorCommits = [{ type: 'feat', breaking: true }];
  const major = calculateVersionBump(majorCommits, '1.0.0');
  assertEqual(major.bump, 'major', 'breaking causes major bump');
  assertEqual(major.next, '2.0.0', 'calculates major version');

  const docsCommits = [{ type: 'docs', breaking: false }];
  const docs = calculateVersionBump(docsCommits, '1.0.0');
  assertEqual(docs.bump, null, 'docs causes no bump');
}

// Test: generateChangelog
console.log('\ngenerateChangelog():');
{
  const mockCommits = [
    { type: 'feat', subject: 'add new feature', scope: null, breaking: false, shortHash: 'abc1234', hash: 'abc1234567890' },
    { type: 'fix', subject: 'fix bug', scope: 'api', breaking: false, shortHash: 'def5678', hash: 'def5678901234' }
  ];

  const changelog = generateChangelog(mockCommits, { emoji: true, includeHash: true });

  assert(changelog.includes('Features'), 'includes Features section');
  assert(changelog.includes('Bug Fixes'), 'includes Bug Fixes section');
  assert(changelog.includes('add new feature'), 'includes feature commit');
  assert(changelog.includes('fix bug'), 'includes fix commit');
  assert(changelog.includes('abc1234'), 'includes commit hash');
  assert(changelog.includes('**api:**'), 'includes scope');
}

// Test: getTags
console.log('\ngetTags():');
{
  const tags = getTags(testDir);
  assert(Array.isArray(tags), 'returns array');
}

// Test: getLatestTag
console.log('\ngetLatestTag():');
{
  const tag = getLatestTag(testDir);
  assert(tag === null || typeof tag === 'string', 'returns string or null');
}

// Test: generateChangelog with breaking changes
console.log('\nbreaking changes:');
{
  const mockCommits = [
    { type: 'feat', subject: 'breaking api change', scope: 'core', breaking: true, shortHash: 'xyz9999', hash: 'xyz9999999999' }
  ];

  const changelog = generateChangelog(mockCommits, { emoji: true });

  assert(changelog.includes('BREAKING CHANGES'), 'includes breaking changes section');
}

// Test: version parsing
console.log('\nversion parsing:');
{
  const v1 = calculateVersionBump([{ type: 'fix', breaking: false }], 'v1.2.3');
  assertEqual(v1.next, '1.2.4', 'handles v prefix');

  const v2 = calculateVersionBump([{ type: 'feat', breaking: false }], '0.5.0');
  assertEqual(v2.next, '0.6.0', 'handles 0.x versions');
}

// Summary
console.log('\n=== Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log('');

process.exit(failed > 0 ? 1 : 0);
