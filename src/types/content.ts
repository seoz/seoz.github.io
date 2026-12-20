export type Language = "en" | "ko";

export type LocalizedText = {
  en: string;
  ko: string;
};

export type ProfileFocus = { label: LocalizedText; items: LocalizedText[] };

export type SocialLink = {
  id: string;
  label: string;
  url: string;
};

export type PressCard = {
  id: string;
  kind: "linkedin" | "book" | "video" | "article";
  meta: LocalizedText;
  title: LocalizedText;
  image: string;
  imageAlt: LocalizedText;
  url: string;
};

export type PressContent = {
  eyebrow: LocalizedText;
  title: LocalizedText;
  body: LocalizedText;
  cards: PressCard[];
};

export type Profile = {
  id: "main";
  name: LocalizedText;
  title: LocalizedText;
  headline: LocalizedText;
  summary: LocalizedText;
  contactEmail: string;
  location: LocalizedText;
  avatarUrl: string;
  socialLinks: SocialLink[];
  focus?: ProfileFocus;
  updatedAt: string;
};

export type TimelineLink = {
  id: string;
  label: LocalizedText;
  url: string;
};

export type TimelineHighlight = {
  tags?: string[];
  images?: string[];
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  imageUrl: string;
  links: TimelineLink[];
};

export type TimelineItem = {
  images?: string[];
  id: string;
  title: LocalizedText;
  role: LocalizedText;
  organization: LocalizedText;
  period: string;
  location: LocalizedText;
  description: LocalizedText;
  links: TimelineLink[];
  highlights?: TimelineHighlight[];
  entryIds?: string[];
  tags: string[];
  section: string;
  imageUrl: string;
  featured: boolean;
  order: number;
  updatedAt: string;
};

export type PortfolioSection = {
  id: string;
  title: LocalizedText;
  eyebrow: LocalizedText;
  order: number;
  visible: boolean;
  updatedAt: string;
};

export type PortfolioLabel = {
  id: string;
  name: LocalizedText;
  accent: string;
  order: number;
  updatedAt: string;
};

export type PortfolioContent = {
  press: PressContent;
  profile: Profile;
  timeline: TimelineItem[];
  sections: PortfolioSection[];
  labels: PortfolioLabel[];
};

export const projectCategories = ["games", "ai", "education", "productivity", "macos", "chrome"] as const;
export type ProjectCategory = typeof projectCategories[number];

export type Project = {
  categories?: ProjectCategory[];
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  image: string;
  demoUrl: string;
  sourceUrl: string;
  order: number;
};
