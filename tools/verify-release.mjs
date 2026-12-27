// Check the frozen v1.0 baseline separately from tests for ongoing development.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const release = readFileSync('index.html');
const built = readFileSync('dist/index.html');
const expected = 'df1cf1e95f6c6636ad197bc783429d059b1822701714c3d5e3efdb135cf97375';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

if (sha256(release) !== expected) {
  throw new Error('The archived index.html has changed. Check the file and its line endings.');
}
if (!built.equals(release)) {
  throw new Error(`The build differs from OpenGame v1.0. This is expected after editing the game.\nBuilt SHA-256  ${sha256(built)}\nArchive SHA-256  ${expected}`);
}
console.log(`OpenGame v1.0 matches byte for byte (${built.length} bytes, SHA-256 ${expected}).`);
