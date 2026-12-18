// `npm start`: install dependencies if they are missing, build, and serve.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 9)) {
  console.error(`Node 20.9 or newer is required. This is Node ${process.versions.node}.`);
  process.exit(1);
}

function run(command) {
  const result = spawnSync(command, { stdio: 'inherit', shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function freePort(port) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(freePort(port + 1)));
    probe.once('listening', () => probe.close(() => resolve(port)));
    probe.listen(port);
  });
}

function hasKey() {
  if (process.env.ANTHROPIC_API_KEY) return true;
  return ['.env.local', '.env'].some(
    (file) => existsSync(file) && /^ANTHROPIC_API_KEY=\S+/m.test(readFileSync(file, 'utf8')),
  );
}

if (!existsSync('node_modules/next')) {
  console.log('Installing dependencies...');
  run('npm install --no-audit --no-fund');
}

console.log('Building...');
run('npx next build');

const port = await freePort(Number(process.env.PORT) || 3000);

if (!hasKey()) {
  console.log(
    '\nANTHROPIC_API_KEY is not set. The app will only run the bundled sample case, replaying a recorded model reply.' +
      '\nTo analyze your own transcripts: ANTHROPIC_API_KEY=sk-ant-... npm start',
  );
}
console.log(`\nOpen http://localhost:${port}\n`);

spawn(`npx next start -p ${port}`, { stdio: 'inherit', shell: true }).on('exit', (code) => process.exit(code ?? 0));
