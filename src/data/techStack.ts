/**
 * The one tech stack list for the whole site:
 * - Skills section shows the entries with `skill: true`
 * - Project cards look logos up here
 * - Admin picks a project's technologies from this list
 *
 * Logos come from devicon (https://devicon.dev). Check a new path returns 200 before adding it:
 * the AWS wordmark file was removed upstream and broke every AWS logo on the site.
 */

const DEVICON = 'https://raw.githubusercontent.com/devicons/devicon/master/icons';
const icon = (path: string) => `${DEVICON}/${path}`;
const AWS_LOGO = icon('amazonwebservices/amazonwebservices-original.svg');

export type TechCategory = 'frontend' | 'backend' | 'mobile' | 'database' | 'cloud' | 'tools';

export interface Tech {
  name: string;
  logo: string | null;
  category: TechCategory;
  /** shown in the "Tools & Tech" skills grid */
  skill?: boolean;
  /** other spellings found in existing data */
  aliases?: string[];
}

export const TECH_CATEGORIES: { id: TechCategory; th: string; en: string }[] = [
  { id: 'frontend', th: 'Frontend', en: 'Frontend' },
  { id: 'backend', th: 'Backend', en: 'Backend' },
  { id: 'mobile', th: 'Mobile', en: 'Mobile' },
  { id: 'database', th: 'ฐานข้อมูล', en: 'Database' },
  { id: 'cloud', th: 'Cloud & DevOps', en: 'Cloud & DevOps' },
  { id: 'tools', th: 'เครื่องมือ / CMS', en: 'Tools / CMS' },
];

export const techStack: Tech[] = [
  // Frontend
  { name: 'JavaScript', logo: icon('javascript/javascript-original.svg'), category: 'frontend', skill: true, aliases: ['JS'] },
  { name: 'TypeScript', logo: icon('typescript/typescript-original.svg'), category: 'frontend', skill: true, aliases: ['TS'] },
  { name: 'React', logo: icon('react/react-original.svg'), category: 'frontend', skill: true, aliases: ['React.js', 'ReactJS'] },
  { name: 'Next.js', logo: icon('nextjs/nextjs-original.svg'), category: 'frontend', skill: true, aliases: ['NextJS', 'Next'] },
  { name: 'Vue.js', logo: icon('vuejs/vuejs-original.svg'), category: 'frontend', skill: true, aliases: ['Vue', 'VueJS'] },
  { name: 'Vite', logo: icon('vitejs/vitejs-original.svg'), category: 'frontend', skill: true, aliases: ['Vite.js', 'ViteJS'] },
  { name: 'Tailwind CSS', logo: icon('tailwindcss/tailwindcss-original.svg'), category: 'frontend', skill: true, aliases: ['Tailwind', 'TailwindCSS'] },
  { name: 'Material-UI', logo: icon('materialui/materialui-original.svg'), category: 'frontend', aliases: ['MUI', 'Material UI'] },

  // Backend
  { name: 'Python', logo: icon('python/python-original.svg'), category: 'backend', skill: true },
  { name: 'FastAPI', logo: icon('fastapi/fastapi-original.svg'), category: 'backend', skill: true },
  { name: 'Django', logo: icon('django/django-plain.svg'), category: 'backend', skill: true },
  { name: 'Flask', logo: icon('flask/flask-original.svg'), category: 'backend', skill: true },
  { name: 'Node.js', logo: icon('nodejs/nodejs-original.svg'), category: 'backend', skill: true, aliases: ['Node', 'NodeJS'] },
  { name: 'Nest.js', logo: icon('nestjs/nestjs-original.svg'), category: 'backend', skill: true, aliases: ['NestJS', 'Nest'] },
  { name: 'OpenCV', logo: icon('opencv/opencv-original.svg'), category: 'backend' },

  // Mobile
  { name: 'React Native', logo: icon('reactnative/reactnative-original.svg'), category: 'mobile', skill: true, aliases: ['ReactNative', 'Reacte Native'] },

  // Database
  { name: 'PostgreSQL', logo: icon('postgresql/postgresql-original.svg'), category: 'database', aliases: ['Postgres'] },
  { name: 'MySQL', logo: icon('mysql/mysql-original.svg'), category: 'database', skill: true },
  { name: 'SQLite', logo: icon('sqlite/sqlite-original.svg'), category: 'database', skill: true },
  { name: 'MongoDB', logo: icon('mongodb/mongodb-original.svg'), category: 'database' },
  { name: 'Prisma', logo: icon('prisma/prisma-original.svg'), category: 'database', skill: true },

  // Cloud & DevOps
  { name: 'AWS', logo: AWS_LOGO, category: 'cloud', skill: true, aliases: ['Amazon Web Services'] },
  { name: 'AWS Amplify', logo: AWS_LOGO, category: 'cloud', aliases: ['Amplify'] },
  { name: 'Amazon S3', logo: AWS_LOGO, category: 'cloud', aliases: ['S3', 'AWS S3'] },
  { name: 'AWS Cognito', logo: AWS_LOGO, category: 'cloud', aliases: ['Cognito', 'Amazon Cognito'] },
  { name: 'Amazon EC2', logo: AWS_LOGO, category: 'cloud', aliases: ['EC2', 'AWS EC2'] },
  { name: 'Docker', logo: icon('docker/docker-original.svg'), category: 'cloud', skill: true },
  { name: 'Linux', logo: icon('linux/linux-original.svg'), category: 'cloud', skill: true },

  // Tools / CMS
  { name: 'Git', logo: icon('git/git-original.svg'), category: 'tools', skill: true },
  { name: 'WordPress', logo: icon('wordpress/wordpress-original.svg'), category: 'tools', skill: true },
  { name: 'Mailu', logo: null, category: 'tools' },
];

const byName = new Map<string, Tech>();
for (const tech of techStack) {
  for (const n of [tech.name, ...(tech.aliases ?? [])]) byName.set(n.toLowerCase(), tech);
}

/** Finds a tech by its name or any alias, ignoring case */
export const findTech = (name: string): Tech | undefined => byName.get(name.trim().toLowerCase());

export const techLogo = (name: string): string | null => findTech(name)?.logo ?? null;

/** The catalog's spelling of a name (e.g. "Tailwind" → "Tailwind CSS"); unknown names are kept */
export const canonicalTech = (name: string): string => findTech(name)?.name ?? name.trim();

export const skills = techStack.filter((t) => t.skill);
