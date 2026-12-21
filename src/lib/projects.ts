'use client';
import { generateClient } from 'aws-amplify/data';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import type { Schema } from '../../amplify/data/resource';
import { seedProjects } from '@/data/projects';

export type ProjectRecord = Schema['Project']['type'];

export interface DisplayProject {
  id: string;
  title: string;
  descriptionTh: string;
  descriptionEn: string;
  tech: string[];
  demoLink: string;
  image?: string;
}

export const dataClient = () => generateClient<Schema>();

export const cleanTech = (tech: ProjectRecord['tech']): string[] =>
  (tech ?? []).filter((t): t is string => !!t);

export const sortProjects = <T extends { sortOrder?: number | null; title: string }>(list: T[]) =>
  [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.title.localeCompare(b.title));

export const imageUrl = async (key?: string | null) => {
  if (!key) return undefined;
  try {
    const { url } = await getUrl({ path: key, options: { expiresIn: 3600 } });
    return url.toString();
  } catch {
    return undefined;
  }
};

const fallback = (): DisplayProject[] =>
  seedProjects.map((p, i) => ({ id: `seed-${i}`, ...p }));

/**
 * Published projects for the public site. Visitors read as guests (identity pool);
 * a signed-in admin reads with their user pool session.
 * Falls back to the built-in list when the backend is empty or unreachable.
 */
let publicProjects: Promise<DisplayProject[]> | null = null;

/** Shared by every section on the page, so the backend is asked only once per visit. */
export function loadPublicProjects(): Promise<DisplayProject[]> {
  publicProjects ??= fetchPublicProjects();
  return publicProjects;
}

async function fetchPublicProjects(): Promise<DisplayProject[]> {
  try {
    const session = await fetchAuthSession().catch(() => null);
    const authMode = session?.tokens ? 'userPool' : 'identityPool';
    const { data, errors } = await dataClient().models.Project.list({ authMode, limit: 1000 });
    if (errors?.length) throw new Error(errors[0].message);
    const published = sortProjects(data.filter((p) => p.published !== false));
    if (!published.length) return fallback();
    return Promise.all(
      published.map(async (p) => ({
        id: p.id,
        title: p.title,
        descriptionTh: p.descriptionTh,
        descriptionEn: p.descriptionEn,
        tech: cleanTech(p.tech),
        demoLink: p.demoLink ?? '',
        image: await imageUrl(p.imageKey),
      })),
    );
  } catch (err) {
    console.warn('Using built-in projects:', err);
    return fallback();
  }
}
