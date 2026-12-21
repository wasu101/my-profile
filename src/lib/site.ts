'use client';
import { useEffect, useState } from 'react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { getUrl } from 'aws-amplify/storage';
import { dataClient } from '@/lib/projects';

export const DEFAULT_PROFILE_IMAGE = '/images/profile.jpg';
export const PROFILE_IMAGE_KEY = 'profileImage';

let settings: Promise<Record<string, string>> | null = null;

/** All site settings as key → value; asked once per visit, {} if the backend is unreachable */
export function loadSiteSettings(): Promise<Record<string, string>> {
  settings ??= (async () => {
    try {
      const session = await fetchAuthSession().catch(() => null);
      const authMode = session?.tokens ? 'userPool' : 'identityPool';
      const { data, errors } = await dataClient().models.SiteSetting.list({ authMode, limit: 100 });
      if (errors?.length) throw new Error(errors[0].message);
      return Object.fromEntries(data.filter((s) => s.value).map((s) => [s.key, s.value as string]));
    } catch (err) {
      console.warn('Site settings unavailable:', err);
      return {};
    }
  })();
  return settings;
}

/** Forget the cached settings (after the admin changes one) */
export const resetSiteSettings = () => {
  settings = null;
};

/**
 * Hero photo URL: the one uploaded in the admin, else the built-in photo.
 * `undefined` while loading, so the page can show a placeholder instead of flashing the old photo.
 */
export function useProfileImage(): string | undefined {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let active = true;
    // never wait more than 2.5 s for the backend
    const fallback = setTimeout(() => active && setSrc((s) => s ?? DEFAULT_PROFILE_IMAGE), 2500);
    loadSiteSettings()
      .then(async (s) => {
        const key = s[PROFILE_IMAGE_KEY];
        if (!key) return DEFAULT_PROFILE_IMAGE;
        const { url } = await getUrl({ path: key, options: { expiresIn: 3600 } });
        return url.toString();
      })
      .catch(() => DEFAULT_PROFILE_IMAGE)
      .then((url) => active && setSrc(url));
    return () => {
      active = false;
      clearTimeout(fallback);
    };
  }, []);
  return src;
}
