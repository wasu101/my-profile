'use client';
import { TechMarquee } from '@/components/Marquee';
import SkillsSection from '@/components/SkillsSection';

export default function SkillsPage() {
  return (
    <div className="pt-20">
      <TechMarquee />
      <SkillsSection />
    </div>
  );
}