import React from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/domains/landing/components/HeroSection";
import { FeatureStepsSection } from "@/domains/landing/components/FeatureStepsSection";
import { BottomFeaturesSection } from "@/domains/landing/components/BottomFeaturesSection";
import ScrollToTop from '@/domains/landing/components/ScrollToTop';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col pt-16 font-[family-name:var(--font-pretendard),var(--font-geist-sans)] -mt-16 bg-[#faf9f8]">
      <ScrollToTop />
      <Header />
      <main className="flex-1 w-full">
        <HeroSection />
        <FeatureStepsSection />
        <BottomFeaturesSection />
      </main>
      <Footer />
    </div>
  );
}
