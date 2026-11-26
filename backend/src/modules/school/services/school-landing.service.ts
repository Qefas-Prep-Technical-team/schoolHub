import prisma, { withRetry } from "../../../config/database";
import { resolveSchoolId } from "./school-access.service";

const LANDING_FIELDS = [
  "heroTitle",
  "heroSubtitle",
  "heroImage",
  "aboutTitle",
  "aboutText",
  "aboutImage",
  "primaryColor",
  "features",
  "testimonials",
  "gallery",
  "contactInfo",
  "customPages",
] as const;

interface ContactInfoRecord {
  email?: string;
  phone?: string;
  address?: string;
  footerText?: string;
  privacyPolicyUrl?: string;
  termsOfServiceUrl?: string;
  [key: string]: unknown;
}

function parseJsonRecord(value: unknown): Record<string, string> {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, string>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, string>;
  }
  return {};
}

function asContactInfo(value: unknown): ContactInfoRecord {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return { ...(value as ContactInfoRecord) };
  }
  return {};
}

export const getSchoolLandingPageService = async (schoolId: string) => {
  const resolvedId = await resolveSchoolId(schoolId);
  if (!resolvedId) throw new Error("School not found");

  const landingPage = await withRetry(
    () =>
      prisma.schoolLandingPage.upsert({
        where: { schoolId: resolvedId },
        update: {},
        create: {
          schoolId: resolvedId,
        },
      }),
    "school.getSchoolLandingPageService",
  );

  const contactInfo = asContactInfo(landingPage.contactInfo);
  return {
    ...landingPage,
    footerText: typeof contactInfo.footerText === "string" ? contactInfo.footerText : "",
    privacyPolicyUrl:
      typeof contactInfo.privacyPolicyUrl === "string" ? contactInfo.privacyPolicyUrl : "",
    termsOfServiceUrl:
      typeof contactInfo.termsOfServiceUrl === "string" ? contactInfo.termsOfServiceUrl : "",
  };
};

export const getSchoolLandingPageBySubdomainService = async (
  subdomain: string,
) => {
  const normalizedSubdomain = subdomain.trim().toLowerCase();
  const school = await withRetry(
    () =>
      prisma.school.findFirst({
        where: {
          subdomain: { equals: normalizedSubdomain, mode: "insensitive" },
        },
        select: {
          id: true,
          name: true,
          subdomain: true,
          logo: true,
          bannerImage: true,
          favicon: true,
          motto: true,
          description: true,
          address: true,
          phone: true,
          schoolEmail: true,
          website: true,
          foundedYear: true,
          principal: true,
          schoolType: true,
          operatingHours: true,
          mapLocation: true,
          socialLinks: true,
          levels: true,
          settings: {
            select: {
              themeColor: true,
            },
          },
          _count: {
            select: {
              students: true,
              teachers: true,
              classes: true,
            },
          },
        },
      }),
    "school.getSchoolLandingPageBySubdomainService.findSchool",
  );
  if (!school) return null;

  const landingPage = await withRetry(
    () =>
      prisma.schoolLandingPage.upsert({
        where: { schoolId: school.id },
        update: {},
        create: {
          schoolId: school.id,
        },
      }),
    "school.getSchoolLandingPageBySubdomainService.upsert",
  );

  const contactInfo = asContactInfo(landingPage.contactInfo);
  const socialLinks = parseJsonRecord(school.socialLinks);

  const footerText =
    typeof contactInfo.footerText === "string" && contactInfo.footerText.trim()
      ? contactInfo.footerText.trim()
      : null;

  const privacyPolicyUrl =
    (typeof contactInfo.privacyPolicyUrl === "string" && contactInfo.privacyPolicyUrl.trim()) ||
    (typeof socialLinks.privacyPolicyUrl === "string" && socialLinks.privacyPolicyUrl.trim()) ||
    null;

  const termsOfServiceUrl =
    (typeof contactInfo.termsOfServiceUrl === "string" && contactInfo.termsOfServiceUrl.trim()) ||
    (typeof socialLinks.termsOfServiceUrl === "string" && socialLinks.termsOfServiceUrl.trim()) ||
    null;

  return {
    landingPage: {
      ...landingPage,
      footerText,
      privacyPolicyUrl,
      termsOfServiceUrl,
    },
    schoolName: school.name,
    schoolLogo: school.logo,
    schoolMotto: school.motto,
    schoolProfile: {
      id: school.id,
      name: school.name,
      subdomain: school.subdomain,
      logo: school.logo,
      bannerImage: school.bannerImage,
      favicon: school.favicon,
      motto: school.motto,
      description: school.description,
      address: school.address,
      phone: school.phone,
      schoolEmail: school.schoolEmail,
      website: school.website,
      foundedYear: school.foundedYear,
      principal: school.principal,
      schoolType: school.schoolType,
      operatingHours: school.operatingHours,
      mapLocation: school.mapLocation,
      socialLinks,
      levels: school.levels || [],
      themeColor: school.settings?.themeColor || null,
      stats: {
        students: school._count.students,
        teachers: school._count.teachers,
        classes: school._count.classes,
      },
    },
    legalLinks: {
      privacyPolicyUrl,
      termsOfServiceUrl,
    },
  };
};

function mergeFooterAndLegalIntoContactInfo(
  existingContactInfo: unknown,
  data: Record<string, unknown>,
): ContactInfoRecord | undefined {
  const hasFooterOrLegal =
    data.footerText !== undefined ||
    data.privacyPolicyUrl !== undefined ||
    data.termsOfServiceUrl !== undefined ||
    data.footerConfig !== undefined;

  if (data.contactInfo === undefined && !hasFooterOrLegal) {
    return undefined;
  }

  const merged: ContactInfoRecord = {
    ...asContactInfo(existingContactInfo),
    ...asContactInfo(data.contactInfo),
  };

  if (data.footerText !== undefined) {
    merged.footerText = typeof data.footerText === "string" ? data.footerText.trim() : "";
  } else if (
    data.footerConfig &&
    typeof data.footerConfig === "object" &&
    "copyrightText" in (data.footerConfig as Record<string, unknown>)
  ) {
    const copyrightText = (data.footerConfig as Record<string, unknown>).copyrightText;
    merged.footerText = typeof copyrightText === "string" ? copyrightText.trim() : "";
  }

  if (data.privacyPolicyUrl !== undefined) {
    merged.privacyPolicyUrl =
      typeof data.privacyPolicyUrl === "string" ? data.privacyPolicyUrl.trim() : "";
  }
  if (data.termsOfServiceUrl !== undefined) {
    merged.termsOfServiceUrl =
      typeof data.termsOfServiceUrl === "string" ? data.termsOfServiceUrl.trim() : "";
  }

  return merged;
}

export const updateSchoolLandingPageService = async (
  schoolId: string,
  data: Record<string, unknown>,
) => {
  const resolvedId = await resolveSchoolId(schoolId);
  if (!resolvedId) throw new Error("School not found");

  const currentData = await withRetry(
    () =>
      prisma.schoolLandingPage.findUnique({
        where: { schoolId: resolvedId },
      }),
    "school.updateSchoolLandingPageService.findCurrent",
  );

  const mergedContactInfo = mergeFooterAndLegalIntoContactInfo(
    currentData?.contactInfo,
    data,
  );

  if (data.isDraft === true) {
    const existingDraft =
      (currentData?.draftData as Record<string, unknown>) || {};
    const newDraftData: Record<string, unknown> = { ...existingDraft };

    for (const field of LANDING_FIELDS) {
      if (data[field] !== undefined) {
        newDraftData[field] = data[field];
      }
    }
    if (mergedContactInfo !== undefined) {
      newDraftData.contactInfo = mergedContactInfo;
    }

    return withRetry(
      () =>
        prisma.schoolLandingPage.upsert({
          where: { schoolId: resolvedId },
          update: { draftData: newDraftData as never },
          create: {
            schoolId: resolvedId,
            draftData: newDraftData as never,
          },
        }),
      "school.updateSchoolLandingPageService.upsertDraft",
    );
  }

  const updateData: Record<string, unknown> = { draftData: null };
  for (const field of LANDING_FIELDS) {
    if (data[field] !== undefined) {
      updateData[field] = data[field];
    }
  }
  if (mergedContactInfo !== undefined) {
    updateData.contactInfo = mergedContactInfo;
  }

  return withRetry(
    () =>
      prisma.schoolLandingPage.upsert({
        where: { schoolId: resolvedId },
        update: updateData as never,
        create: {
          schoolId: resolvedId,
          ...(updateData as Record<string, never>),
        },
      }),
    "school.updateSchoolLandingPageService.publish",
  );
};

