export interface TenantFeatureItem {
  title: string;
  description: string;
  icon?: string;
}

export interface TenantTestimonialItem {
  name: string;
  role: string;
  text: string;
}

export interface TenantCustomBlock {
  id: string;
  type: string;
  content: {
    title?: string;
    subtitle?: string;
    bgImage?: string;
    overlayOpacity?: number;
    heading?: string;
    text?: string;
    padding?: string;
    backgroundColor?: string;
    textColor?: string;
    alignment?: string;
    images?: string[];
  };
}

export interface TenantCustomPage {
  id: string;
  title: string;
  slug: string;
  blocks?: TenantCustomBlock[];
}

export interface TenantContactInfo {
  email?: string;
  phone?: string;
  address?: string;
  footerText?: string;
  privacyPolicyUrl?: string;
  termsOfServiceUrl?: string;
}

export interface TenantLandingPageData {
  id?: string;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  heroImage?: string | null;
  aboutTitle?: string | null;
  aboutText?: string | null;
  aboutImage?: string | null;
  primaryColor?: string | null;
  features?: TenantFeatureItem[] | null;
  testimonials?: TenantTestimonialItem[] | null;
  gallery?: string[] | null;
  contactInfo?: TenantContactInfo | null;
  customPages?: TenantCustomPage[] | null;
  footerText?: string | null;
  privacyPolicyUrl?: string | null;
  termsOfServiceUrl?: string | null;
}

export interface TenantSchoolProfile {
  id: string;
  name: string;
  subdomain?: string | null;
  logo?: string | null;
  bannerImage?: string | null;
  favicon?: string | null;
  motto?: string | null;
  description?: string | null;
  address?: string | null;
  phone?: string | null;
  schoolEmail?: string | null;
  website?: string | null;
  foundedYear?: number | null;
  principal?: string | null;
  schoolType?: string | null;
  operatingHours?: string | null;
  mapLocation?: string | null;
  socialLinks?: Record<string, string> | null;
  levels?: string[];
  themeColor?: string | null;
  stats?: {
    students: number;
    teachers: number;
    classes: number;
  };
}

export interface TenantSchoolResponse {
  landingPage?: TenantLandingPageData | null;
  schoolName: string;
  schoolLogo?: string | null;
  schoolMotto?: string | null;
  schoolProfile?: TenantSchoolProfile | null;
  legalLinks?: {
    privacyPolicyUrl?: string | null;
    termsOfServiceUrl?: string | null;
  } | null;
}

export interface ResolvedLegalLink {
  href: string;
  isExternal: boolean;
}

export interface ResolvedTenantConfig {
  schoolName: string;
  schoolLogo: string | null;
  schoolMotto: string | null;
  primaryColor: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string | null;
  aboutTitle: string;
  aboutText: string | null;
  aboutImage: string | null;
  features: TenantFeatureItem[];
  testimonials: TenantTestimonialItem[];
  gallery: string[];
  customPages: TenantCustomPage[];
  profile: TenantSchoolProfile | null;
  contact: {
    address: string | null;
    phone: string | null;
    email: string | null;
    operatingHours: string | null;
    website: string | null;
  };
  socialLinks: Array<{ platform: string; url: string }>;
  footerText: string;
  legalLinks: {
    privacy: ResolvedLegalLink;
    terms: ResolvedLegalLink;
  };
}

const GENERIC_HERO_TITLES = new Set(["welcome to our school"]);
const GENERIC_HERO_SUBTITLES = new Set([
  "empowering students to achieve their full potential.",
]);
const GENERIC_ABOUT_TITLES = new Set(["about us"]);
const GENERIC_ABOUT_TEXTS = new Set([
  "we provide a supportive and challenging learning environment that fosters academic excellence, critical thinking, and character development.",
]);
const GENERIC_PRIMARY_COLORS = new Set(["#2563eb", "#3b82f6"]);

function cleanText(value?: string | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isGenericCartoonFallback(url: string | null): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  return lower.includes("/image/backgroundschool") || lower.includes("backgroundschool");
}

function resolveSafeLegalLink(rawUrl: string | null | undefined, fallbackPath: string): ResolvedLegalLink {
  const cleaned = cleanText(rawUrl);
  if (!cleaned) {
    return { href: fallbackPath, isExternal: false };
  }
  if (cleaned.startsWith("/")) {
    return { href: cleaned, isExternal: false };
  }
  if (/^https?:\/\//i.test(cleaned)) {
    return { href: cleaned, isExternal: true };
  }
  return { href: fallbackPath, isExternal: false };
}

export function resolveTenantConfig(data: TenantSchoolResponse): ResolvedTenantConfig {
  const lp = data.landingPage ?? null;
  const profile = data.schoolProfile ?? null;
  const schoolName = cleanText(profile?.name) || cleanText(data.schoolName) || "School Portal";
  const schoolLogo = cleanText(profile?.logo) || cleanText(data.schoolLogo);
  const schoolMotto = cleanText(profile?.motto) || cleanText(data.schoolMotto);

  const rawHeroTitle = cleanText(lp?.heroTitle);
  const heroTitle =
    rawHeroTitle && !GENERIC_HERO_TITLES.has(rawHeroTitle.toLowerCase())
      ? rawHeroTitle
      : schoolName;

  const rawHeroSubtitle = cleanText(lp?.heroSubtitle);
  const heroSubtitle =
    rawHeroSubtitle && !GENERIC_HERO_SUBTITLES.has(rawHeroSubtitle.toLowerCase())
      ? rawHeroSubtitle
      : schoolMotto ||
        cleanText(profile?.description) ||
        `Official school portal and admissions hub for ${schoolName}.`;

  const rawHeroImage = cleanText(lp?.heroImage);
  const profileBanner = cleanText(profile?.bannerImage);
  const heroImage =
    rawHeroImage && !isGenericCartoonFallback(rawHeroImage)
      ? rawHeroImage
      : profileBanner && !isGenericCartoonFallback(profileBanner)
        ? profileBanner
        : null;

  const rawAboutTitle = cleanText(lp?.aboutTitle);
  const aboutTitle =
    rawAboutTitle && !GENERIC_ABOUT_TITLES.has(rawAboutTitle.toLowerCase())
      ? rawAboutTitle
      : `About ${schoolName}`;

  const rawAboutText = cleanText(lp?.aboutText);
  const aboutText =
    rawAboutText && !GENERIC_ABOUT_TEXTS.has(rawAboutText.toLowerCase())
      ? rawAboutText
      : cleanText(profile?.description);

  const rawAboutImage = cleanText(lp?.aboutImage);
  const aboutImage =
    rawAboutImage && !isGenericCartoonFallback(rawAboutImage)
      ? rawAboutImage
      : profileBanner && !isGenericCartoonFallback(profileBanner)
        ? profileBanner
        : null;

  const rawLandingColor = cleanText(lp?.primaryColor);
  const profileThemeColor = cleanText(profile?.themeColor);
  const primaryColor =
    rawLandingColor && !GENERIC_PRIMARY_COLORS.has(rawLandingColor.toLowerCase())
      ? rawLandingColor
      : profileThemeColor || rawLandingColor || "#2563eb";

  const features = Array.isArray(lp?.features)
    ? lp.features.filter((f): f is TenantFeatureItem => Boolean(f && cleanText(f.title)))
    : [];

  const testimonials = Array.isArray(lp?.testimonials)
    ? lp.testimonials.filter((t): t is TenantTestimonialItem => Boolean(t && cleanText(t.text)))
    : [];

  const gallery = Array.isArray(lp?.gallery)
    ? lp.gallery.filter((img): img is string => typeof img === "string" && !isGenericCartoonFallback(img))
    : [];

  const customPages = Array.isArray(lp?.customPages) ? lp.customPages : [];

  const contactInfo = lp?.contactInfo ?? null;
  const contact = {
    address: cleanText(contactInfo?.address) || cleanText(profile?.address),
    phone: cleanText(contactInfo?.phone) || cleanText(profile?.phone),
    email: cleanText(contactInfo?.email) || cleanText(profile?.schoolEmail),
    operatingHours: cleanText(profile?.operatingHours),
    website: cleanText(profile?.website),
  };

  const reservedSocialKeys = new Set(["privacyPolicyUrl", "termsOfServiceUrl"]);
  const socialLinks = Object.entries(profile?.socialLinks || {})
    .filter(([key, url]) => !reservedSocialKeys.has(key) && typeof url === "string" && /^https?:\/\//i.test(url.trim()))
    .map(([platform, url]) => ({ platform, url: url.trim() }));

  const footerText =
    cleanText(lp?.footerText) ||
    cleanText(contactInfo?.footerText) ||
    `© ${new Date().getFullYear()} ${schoolName}. All rights reserved. Powered by Qefas Hub`;

  const legalLinks = {
    privacy: resolveSafeLegalLink(
      data.legalLinks?.privacyPolicyUrl || lp?.privacyPolicyUrl || contactInfo?.privacyPolicyUrl,
      "/privacy",
    ),
    terms: resolveSafeLegalLink(
      data.legalLinks?.termsOfServiceUrl || lp?.termsOfServiceUrl || contactInfo?.termsOfServiceUrl,
      "/terms",
    ),
  };

  return {
    schoolName,
    schoolLogo,
    schoolMotto,
    primaryColor,
    heroTitle,
    heroSubtitle,
    heroImage,
    aboutTitle,
    aboutText,
    aboutImage,
    features,
    testimonials,
    gallery,
    customPages,
    profile,
    contact,
    socialLinks,
    footerText,
    legalLinks,
  };
}

