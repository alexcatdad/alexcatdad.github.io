import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const tag = process.argv[2];
if (!/^resume-v\d+\.\d+\.\d+$/.test(tag)) {
  throw new Error('Usage: bun run resume:sync resume-v1.0.1');
}

async function download(path: string) {
  const url = `https://raw.githubusercontent.com/alexcatdad/alexcatdad/refs/tags/${tag}/${path}`;
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

const [resume, prompt] = await Promise.all([download('resume.json'), download('prompt.md')]);
if (!JSON.parse(resume).basics?.name || !prompt.includes('Read the attached resume.json')) {
  throw new Error('Unexpected public résumé or prompt. Check the release before updating.');
}
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const release = { tag, resume: hash(resume), prompt: hash(prompt) };
const dir = new URL('../src/content/resume/', import.meta.url);
await writeFile(new URL('alex.json', dir), resume);
await writeFile(new URL('prompt.md', dir), prompt);
await writeFile(new URL('release.json', dir), `${JSON.stringify(release, null, 2)}\n`);
console.log(`Synced ${tag}. Review the changes and run bun run build.`);
