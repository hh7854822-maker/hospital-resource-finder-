const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');

const uvCandidates = [
  'uv',
  path.join(process.env.USERPROFILE || '', '.cargo', 'bin', 'uv.exe'),
];

const uvCmd = uvCandidates.find((cmd) => {
  if (cmd === 'uv') {
    const res = spawnSync('uv', ['--version'], { stdio: 'ignore' });
    return res.status === 0;
  }
  return fs.existsSync(cmd);
});

const args = ['scripts/generate_all_docs.py'];
let result;

if (uvCmd) {
  result = spawnSync(
    uvCmd,
    [
      'run',
      '--with',
      'python-docx',
      '--with',
      'python-pptx',
      '--with',
      'openpyxl',
      '--with',
      'matplotlib',
      '--with',
      'pandas',
      '--with',
      'pillow',
      'python',
      ...args,
    ],
    { cwd: rootDir, stdio: 'inherit' }
  );
} else {
  result = spawnSync('python', args, { cwd: rootDir, stdio: 'inherit' });
}

if (result.error) {
  console.error('[DOCS] Failed to invoke Python/uv:', result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 0);
