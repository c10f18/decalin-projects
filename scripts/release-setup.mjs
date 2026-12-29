// 새 다운로드형 프로젝트 저장소에 Deploy Hook Secret을 등록한다.
//   pnpm release:setup <owner/repo>
// 허브 훅은 이 저장소(메인 체크아웃) 루트의 .env 에서 읽고, 프로젝트 훅은 물어본다.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseEnv } from 'node:util';

const HOOK_PREFIX = 'https://api.cloudflare.com/';

function fail(message) {
  console.error(message);
  process.exit(1);
}

const repo = process.argv[2];
if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) fail('사용법: pnpm release:setup <owner/repo>');

// worktree에서 실행해도 같은 .env를 보도록 메인 체크아웃 위치를 찾는다.
const gitDir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
  encoding: 'utf8',
}).trim();
const envPath = join(dirname(gitDir), '.env');
const env = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};

const hubHook = env.HUB_DEPLOY_HOOK?.trim();
if (!hubHook?.startsWith(HOOK_PREFIX)) fail(`${envPath} 에 HUB_DEPLOY_HOOK=<허브 훅 주소> 를 적어 주세요.`);

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const siteHook = (await prompt.question('이 프로젝트의 Deploy Hook 주소: ')).trim();
prompt.close();
if (!siteHook.startsWith(HOOK_PREFIX)) fail(`주소는 ${HOOK_PREFIX} 로 시작해야 합니다.`);

// 값은 명령 인자에 남지 않도록 표준 입력으로 넘긴다.
for (const [name, value] of [['SITE_DEPLOY_HOOK', siteHook], ['HUB_DEPLOY_HOOK', hubHook]]) {
  try {
    execFileSync('gh', ['secret', 'set', name, '-R', repo], {
      input: value,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
  } catch {
    fail(`${name} 등록 실패 (${repo})`);
  }
}
console.log(`${repo} 에 Secret 2개를 등록했습니다.`);
