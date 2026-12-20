import { readFile } from "node:fs/promises";
import { PortfolioApp } from "@/src/components/PortfolioApp";

export default async function Home() {
  const portrait = await readFile(".portrait.json", "utf8").then(JSON.parse).catch(() => null);
  return <PortfolioApp portrait={portrait} />;
}
