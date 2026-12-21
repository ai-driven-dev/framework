'use strict';
const { semver, releaseTag, compare } = require('./versions.cjs');
const OFFICIAL_REPO = 'ai-driven-dev/framework';

function clean(value) {
  return typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 180) : '';
}

async function request(fetcher, url, signal) {
  const response = await fetcher(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'aidd-maintenance' }, signal });
  if (!response.ok) throw new Error('Release unavailable');
  return response.json();
}

async function releaseTitle(fetcher, repo, tag) {
  const encodedRepo = repo.split('/').map(encodeURIComponent).join('/');
  const video = await request(fetcher, `https://github.com/${encodedRepo}/releases/download/${encodeURIComponent(tag)}/release-video.json`, AbortSignal.timeout(1500));
  const title = clean(video.title);
  if (!title) throw new Error('Release title unavailable');
  return title;
}

async function releaseManifest(fetcher, ref, signal) {
  const url = `https://raw.githubusercontent.com/${OFFICIAL_REPO}/${encodeURIComponent(ref)}/.release-please-manifest.json`;
  const data = await request(fetcher, url, signal);
  const pluginVersions = {};
  for (const [key, value] of Object.entries(data)) {
    if (/^plugins\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) && semver(value)) pluginVersions[key.slice(8)] = value;
  }
  return { version: data['.'], pluginVersions };
}

async function latestRelease(fetcher, repo, channel) {
  const signal = AbortSignal.timeout(3500);
  const officialStable = repo === OFFICIAL_REPO && !channel;
  if (officialStable) {
    try {
      const { version, pluginVersions } = await releaseManifest(fetcher, 'main', AbortSignal.timeout(2000));
      if (typeof version === 'string' && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version)) {
        const tag = `v${version}`;
        return { tag, title: tag, titlePending: true, pluginVersions };
      }
    } catch { /* Fall back to published releases when raw content is unavailable. */ }
  }
  const encodedRepo = repo.split('/').map(encodeURIComponent).join('/');
  const pageSize = officialStable ? 10 : 100;
  let selected;
  // Component releases can hide the marketplace release; keep walking while a page is full.
  for (let page = 1; page <= 5; page++) {
    const releases = await request(fetcher, `https://api.github.com/repos/${encodedRepo}/releases?per_page=${pageSize}&page=${page}`, signal);
    if (!Array.isArray(releases)) throw new Error('Invalid releases');
    for (const release of releases) {
      const parsed = releaseTag(release.tag_name);
      if (!parsed || release.draft) continue;
      const releaseChannel = parsed.prerelease[0] || '';
      if (releaseChannel !== channel || (!channel && release.prerelease)) continue;
      if (!selected || compare(parsed, selected.parsed) > 0) selected = { release, parsed };
    }
    if (releases.length < pageSize || (officialStable && selected)) break;
  }
  if (!selected) throw new Error('No matching marketplace release');
  const release = selected.release;
  const titlePending = Array.isArray(release.assets) && release.assets.some(asset => asset.name === 'release-video.json');
  return { tag: release.tag_name, title: clean(release.name) || release.tag_name, titlePending };
}

async function releasePluginVersions(fetcher, repo, tag) {
  if (repo !== OFFICIAL_REPO) return null;
  try {
    const { version, pluginVersions } = await releaseManifest(fetcher, tag, AbortSignal.timeout(1500));
    return semver(version) && compare(semver(version), releaseTag(tag)) === 0 ? pluginVersions : null;
  } catch { return null; }
}

module.exports = {OFFICIAL_REPO,clean,request,releaseTitle,latestRelease,releasePluginVersions};
