import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, resolve, sep } from 'node:path';

const root = resolve(process.cwd(), '..');
const docs = root;
if (!existsSync(resolve(root, 'README.md'))) throw new Error(`Repository root not found: ${root}`);

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory() && ['.git', 'node_modules', 'dist', 'target'].includes(entry.name)) return [];
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(fullPath);
    return entry.isFile() && /\.(md|mdx|markdown)$/i.test(extname(entry.name)) ? [fullPath] : [];
  });
}

const files = markdownFiles(docs);
const errors = [];
let checked = 0;
const linkPattern = /!?\[[^\]]*\]\((<[^>]+>|[^)\s]+)(?:\s+["'][^)]*["'])?\)/g;

for (const file of files) {
  const content = readFileSync(file, 'utf8');
  for (const match of content.matchAll(linkPattern)) {
    let target = match[1];
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
    if (/^(https?:|mailto:|tel:|data:)/i.test(target) || target.startsWith('#')) continue;
    const pathname = target.split(/[?#]/, 1)[0];
    if (!pathname) continue;
    let decoded;
    try { decoded = decodeURIComponent(pathname); } catch { decoded = pathname; }
    const candidate = isAbsolute(decoded) ? resolve(root, `.${decoded}`) : resolve(dirname(file), decoded);
    if (candidate !== root && !candidate.startsWith(root + sep)) {
      errors.push(`${file.slice(root.length + 1)}: link escapes project: ${target}`);
      continue;
    }
    checked += 1;
    let valid = existsSync(candidate);
    if (valid && statSync(candidate).isDirectory()) {
      valid = ['index.md', 'README.md'].some(name => existsSync(resolve(candidate, name)));
    }
    if (!valid) errors.push(`${file.slice(root.length + 1)}: broken local link: ${target}`);
  }
}

console.log(`Checked ${files.length} Markdown files and ${checked} local links.`);
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log('Documentation links are valid.');
}
