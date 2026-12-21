'use client';
import { TextMarquee } from '@/components/Marquee';
import AboutSection from '@/components/AboutSection';

export default function AboutPage() {
  return (
    <div className="pt-20">
      <TextMarquee set="intro" tone="ink" />
      <AboutSection />
    </div>
  );
}