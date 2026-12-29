// packages/docs-viewer/src/releaseNotes.ts
//
// 다운로드형 프로젝트의 릴리즈 노트를 빌드 시점에 GitHub Releases에서 가져온다.
//   · Release 본문이 있으면 → 그 본문
//   · 본문이 비어 있으면    → content/changelog/<태그>.md (있을 때)
// GitHub 조회에 실패하면 Cloudflare Pages 빌드는 중단한다(이전 배포가 유지됨).
// 로컬에서는 경고만 남기고 md 파일로 그린다.

import { globToPosts, type PostModule } from './postUtils';

interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  body_html?: string;
  html_url: string;
  published_at: string;
  draft: boolean;
  prerelease: boolean;
}

const cache = new Map<string, Promise<GitHubRelease[]>>();

async function requestReleases(repoUrl: string): Promise<GitHubRelease[]> {
  const repo = new URL(repoUrl).pathname.replace(/^\/+|\/+$/g, '');
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.full+json', // body_html 포함
    'User-Agent': 'docs-viewer',
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  // 빌드 로그로 토큰 적용 여부를 확인할 수 있게 남긴다. 토큰 값은 출력하지 않는다.
  const auth = `토큰 ${headers.Authorization ? '있음' : '없음'}, 남은 한도 ${res.headers.get('x-ratelimit-remaining')}/${res.headers.get('x-ratelimit-limit')}`;
  if (!res.ok) throw new Error(`GitHub releases 조회 실패: ${repo} (HTTP ${res.status}, ${auth})`);
  console.log(`GitHub releases 조회: ${repo} (${auth})`);
  const releases = (await res.json()) as GitHubRelease[];
  return releases.filter((r) => !r.draft && !r.prerelease);
}

function fetchReleases(repoUrl: string): Promise<GitHubRelease[]> {
  let pending = cache.get(repoUrl);
  if (!pending) {
    pending = requestReleases(repoUrl).catch((error) => {
      if (process.env.CF_PAGES) throw error;
      console.warn(String(error));
      return [];
    });
    cache.set(repoUrl, pending);
  }
  return pending;
}

/** 최신 릴리즈의 태그. 릴리즈가 없거나 조회에 실패하면 undefined. */
export async function latestVersion(repoUrl: string): Promise<string | undefined> {
  return (await fetchReleases(repoUrl))[0]?.tag_name;
}

export async function loadReleaseNotes(
  repoUrl: string,
  modules: Record<string, any>
): Promise<PostModule[]> {
  const local = new Map(globToPosts(modules).map((post) => [post.slug, post]));

  for (const release of await fetchReleases(repoUrl)) {
    const slug = release.tag_name.replaceAll('/', '-');
    const written = local.get(slug);
    const hasBody = Boolean(release.body?.trim());
    if (written && !hasBody) continue;

    local.set(slug, {
      slug,
      title: release.name?.trim() || release.tag_name,
      date: release.published_at,
      tags: ['release'],
      html: hasBody
        ? release.body_html
        : `<p><a href="${release.html_url}">GitHub에서 릴리즈 보기</a></p>`,
    });
  }

  return [...local.values()];
}
