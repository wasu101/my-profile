'use client';
import { CrossMarquee } from '@/components/Marquee';
import ProjectsSection from '@/components/ProjectsSection';

export default function ProjectsPage() {
  return (
    <div className="pt-20">
      <CrossMarquee set="work" />
      <ProjectsSection />
    </div>
  );
}