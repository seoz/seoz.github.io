import type { Metadata } from "next";
import { PortfolioApp } from "@/src/components/PortfolioApp";

export const metadata: Metadata = {
  title: "Career journey",
  description: "Explore Daniel Juyung Seo’s career journey, leadership, talks, open-source work, mentoring, and research.",
};

export default function Careers() {
  return <PortfolioApp page="careers" />;
}
