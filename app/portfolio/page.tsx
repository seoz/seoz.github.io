import type { Metadata } from "next";
import { PortfolioApp } from "@/src/components/PortfolioApp";

const title = "Portfolio";
const description = "Explore personal projects built by Daniel Juyung Seo.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, url: "/portfolio/", images: ["/og.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export default function Portfolio() {
  return <PortfolioApp page="portfolio" />;
}
