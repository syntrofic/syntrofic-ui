// Shared pinned-upstream access for the website content snapshots.
// Astryx source excerpts © Meta Platforms, Inc. and affiliates (MIT).
import {writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const UPSTREAM_REVISION = '0b48882df9c0bf8e49c8f7306737b6972c8dcd15';
export const UPSTREAM_ROOT = process.env.ASTRYX_UPSTREAM_ROOT
  ? resolve(process.env.ASTRYX_UPSTREAM_ROOT)
  : '/tmp/astryx-pinned-0b48882';

// Changelog bodies on the live official docs site (astryx.atmeta.com) track the
// v0.7.19 version bump, which is ahead of the pinned UPSTREAM_REVISION (v0.7.17).
// Snapshot changelog pages from this revision without retargeting the rest of the
// docs pipeline.
export const CHANGELOG_REVISION = 'cb7f3988b6e1b49e2b9aa4baad81bf7626568099';
export const CHANGELOG_ROOT = process.env.ASTRYX_CHANGELOG_ROOT
  ? resolve(process.env.ASTRYX_CHANGELOG_ROOT)
  : '/tmp/astryx-changelog-cb7f398';

export function upstreamPath(...parts) {
  return join(UPSTREAM_ROOT, ...parts);
}

export function importFile(path) {
  return import(pathToFileURL(path).href);
}

/** Sanitize a doc object for JSON serialization (strip functions, symbols, etc.). */
export function sanitizeForJson(value) {
  return JSON.parse(JSON.stringify(value, (_key, item) => {
    if (typeof item === 'function' || typeof item === 'symbol') return undefined;
    return item;
  }));
}

export async function writeGeneratedJson(filename, value) {
  await writeFile(new URL(`./${filename}`, import.meta.url), `${JSON.stringify(value, null, 2)}\n`);
}

/** Themes' icon registries hold React elements; the serializable registry keeps their names separately. */
export function withoutIcons(theme) {
  const {icons: _icons, ...serializable} = theme ?? {};
  return sanitizeForJson(serializable);
}
