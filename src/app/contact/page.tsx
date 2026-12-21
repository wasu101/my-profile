'use client';
import { TextMarquee } from '@/components/Marquee';
import ContactSection from '@/components/ContactSection';

export default function ContactPage() {
  return (
    <div className="pt-20">
      <TextMarquee set="contact" tone="yellow" />
      <ContactSection />
    </div>
  );
}