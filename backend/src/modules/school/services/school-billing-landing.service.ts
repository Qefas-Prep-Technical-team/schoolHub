import prisma, { withRetry } from "../../../config/database";
import { createNotification } from "../../notification/notification.service";
import { MailService } from "../../notification/mail.service";
import { resolveSchoolId } from "./school-access.service";
import { getSchoolStatsService } from "./school-dashboard.service";
export {
  getSchoolLandingPageService,
  getSchoolLandingPageBySubdomainService,
  updateSchoolLandingPageService,
} from "./school-landing.service";

/**
 * Fetch consolidated billing data for a school
 */
export const getSchoolBillingService = async (
  schoolId: string,
  page = 1,
  limit = 5,
) => {
  const school = await withRetry(
    () =>
      prisma.school.findFirst({
        where: {
          OR: [{ id: schoolId }, { tenantId: schoolId }],
        },
        select: {
          id: true,
          plan: true,
          planId: true,
          subscriptionStatus: true,
          subscriptionEnd: true,
          isTrialActive: true,
          lastPaymentDate: true,
          paystackCustomerCode: true,
          billingCycle: true,
          subscriptionPlanId: true,
        },
      }),
    "school.getSchoolBillingService.findSchool",
  );

  if (!school) {
    throw new Error(
      `School not found for ID: "${schoolId}". Billing data cannot be fetched.`,
    );
  }

  const resolvedId = school.id;
  const skip = (page - 1) * limit;

  const [
    stats,
    transactions,
    totalTransactions,
    storageMetric,
    absoluteLatestTransaction,
    pendingDowngrade,
  ] = await Promise.all([
    getSchoolStatsService(resolvedId),
    withRetry(
      () =>
        prisma.transaction.findMany({
          where: { schoolId: resolvedId, NOT: { status: "PENDING_DOWNGRADE" } },
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
        }),
      "school.getSchoolBillingService.transactions",
    ),
    withRetry(
      () =>
        prisma.transaction.count({
          where: { schoolId: resolvedId, NOT: { status: "PENDING_DOWNGRADE" } },
        }),
      "school.getSchoolBillingService.count",
    ),
    withRetry(
      () =>
        prisma.fileMetric.aggregate({
          where: { schoolId: resolvedId },
          _sum: { fileSize: true },
        }),
      "school.getSchoolBillingService.storage",
    ),
    withRetry(
      () =>
        prisma.transaction.findFirst({
          where: { schoolId: resolvedId, NOT: { status: "PENDING_DOWNGRADE" } },
          orderBy: { createdAt: "desc" },
        }),
      "school.getSchoolBillingService.latestTransaction",
    ),
    withRetry(
      () =>
        prisma.transaction.findFirst({
          where: { schoolId: resolvedId, status: "PENDING_DOWNGRADE" },
          orderBy: { createdAt: "desc" },
          select: { plan: true, billingCycle: true, createdAt: true },
        }),
      "school.getSchoolBillingService.pendingDowngrade",
    ),
  ]);

  const subscriptionPlan = school.subscriptionPlanId
    ? await withRetry(
      () =>
        prisma.subscriptionPlan.findUnique({
          where: { id: school.subscriptionPlanId! },
        }),
      "school.getSchoolBillingService.plan",
    )
    : null;

  const isExpired =
    school.subscriptionEnd && new Date(school.subscriptionEnd) < new Date();

  return {
    subscription: {
      plan: isExpired
        ? "FREE"
        : school.isTrialActive && subscriptionPlan
          ? subscriptionPlan.type
          : school.plan,
      planId: school.planId,
      subscriptionStatus: school.isTrialActive
        ? "TRIAL"
        : isExpired
          ? "EXPIRED"
          : school.subscriptionStatus,
      subscriptionEnd: school.subscriptionEnd,
      isTrialActive: school.isTrialActive,
      lastPaymentDate: school.lastPaymentDate,
      paystackCustomerCode: school.paystackCustomerCode,
      subscriptionPlanId: school.subscriptionPlanId,
      billingCycle:
        school.billingCycle ||
        absoluteLatestTransaction?.billingCycle ||
        "monthly",
      amount: isExpired
        ? 0
        : school.billingCycle === "yearly"
          ? subscriptionPlan?.yearlyPrice || 0
          : subscriptionPlan?.monthlyPrice || 0,
      features: isExpired ? [] : subscriptionPlan?.features || [],
    },
    usage: {
      ...stats,
      storageBytes: storageMetric._sum.fileSize
        ? Number(storageMetric._sum.fileSize)
        : 0,
    },
    transactions,
    totalTransactions,
    pendingDowngrade: pendingDowngrade
      ? {
        plan: pendingDowngrade.plan,
        billingCycle: pendingDowngrade.billingCycle,
        scheduledAt: pendingDowngrade.createdAt,
      }
      : null,
  };
};

export interface SubmitInquiryInput {
  subdomain: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function buildSchoolInquiryEmailHtml(params: {
  schoolName: string;
  senderName: string;
  senderEmail: string;
  senderPhone?: string;
  subject: string;
  message: string;
  inquiriesUrl: string;
}): string {
  const safeSchool = escapeHtml(params.schoolName);
  const safeName = escapeHtml(params.senderName);
  const safeEmail = escapeHtml(params.senderEmail);
  const safePhone = params.senderPhone ? escapeHtml(params.senderPhone) : "Not provided";
  const safeSubject = escapeHtml(params.subject);
  const safeMessage = escapeHtml(params.message).replace(/\r?\n/g, "<br />");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>New Website Inquiry - ${safeSchool}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:28px 16px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#2563eb;">New School Website Inquiry</p>
              <h1 style="margin:6px 0 0 0;font-size:20px;font-weight:800;color:#0f172a;">${safeSchool}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                A prospective parent or visitor submitted an inquiry on your school portal. You can reply directly to this email to respond to <strong>${safeName}</strong>.
              </p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#334155;">
                    <div><strong>From:</strong> ${safeName}</div>
                    <div><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color:#2563eb;text-decoration:none;">${safeEmail}</a></div>
                    <div><strong>Phone:</strong> ${safePhone}</div>
                    <div><strong>Subject:</strong> ${safeSubject}</div>
                  </td>
                </tr>
              </table>
              <div style="padding:16px;border-left:4px solid #2563eb;background:#f8fafc;border-radius:0 12px 12px 0;font-size:14px;line-height:1.7;color:#1e293b;">
                ${safeMessage}
              </div>
              <p style="margin:22px 0 0 0;font-size:13px;">
                <a href="${params.inquiriesUrl}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#ffffff;font-weight:700;text-decoration:none;border-radius:10px;">
                  View in Admin Inquiries
                </a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
              Sent on behalf of ${safeSchool} via Qefas Hub. Hit Reply to respond directly to ${safeEmail}.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const submitInquiryService = async (input: SubmitInquiryInput) => {
  const normalizedSubdomain = input.subdomain.trim().toLowerCase();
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
          schoolEmail: true,
          landingPage: {
            select: {
              contactInfo: true,
            },
          },
          admins: {
            where: { active: true },
            orderBy: { createdAt: "asc" },
            select: {
              role: true,
              admin: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      }),
    "school.submitInquiryService.findSchool",
  );

  if (!school) return null;

  const trimmedName = input.name.trim();
  const normalizedEmail = input.email.trim().toLowerCase();
  const trimmedPhone = input.phone?.trim() || undefined;
  const trimmedSubject = input.subject?.trim() || "Website Inquiry";
  const trimmedMessage = input.message.trim();

  // Prevent accidental duplicate emails from double-submits within 60 seconds
  const recentDuplicate = await withRetry(
    () =>
      prisma.inquiry.findFirst({
        where: {
          schoolId: school.id,
          email: normalizedEmail,
          message: trimmedMessage,
          createdAt: { gte: new Date(Date.now() - 60_000) },
        },
        orderBy: { createdAt: "desc" },
      }),
    "school.submitInquiryService.checkDuplicate",
  );

  if (recentDuplicate) {
    return {
      inquiry: recentDuplicate,
      duplicate: true,
      emailSent: true,
    };
  }

  const inquiry = await withRetry(
    () =>
      prisma.inquiry.create({
        data: {
          schoolId: school.id,
          name: trimmedName,
          email: normalizedEmail,
          phone: trimmedPhone,
          subject: trimmedSubject,
          message: trimmedMessage,
          status: "UNREAD",
        },
      }),
    "school.submitInquiryService.createInquiry",
  );

  try {
    await createNotification({
      recipientType: "SCHOOL",
      recipientId: school.id,
      type: "GENERAL",
      title: "New Website Inquiry",
      message: `You have a new inquiry from ${trimmedName} (${normalizedEmail}).`,
      link: "/dashboard/admin/inquiries",
    });
  } catch (notifyErr) {
    console.error("[submitInquiryService] In-app notification failed:", notifyErr);
  }

  // Resolve the school's real inbox: Landing Page Contact Email -> School Profile Email -> Primary Admin Email
  const contactInfo =
    school.landingPage?.contactInfo &&
    typeof school.landingPage.contactInfo === "object" &&
    !Array.isArray(school.landingPage.contactInfo)
      ? (school.landingPage.contactInfo as Record<string, unknown>)
      : {};

  const primaryAdminEmail =
    school.admins.find((sa) => sa.role === "SCHOOL_OWNER" || sa.role === "PRINCIPAL")?.admin.email ||
    school.admins[0]?.admin.email;

  const destinationEmail = isValidEmail(contactInfo.email)
    ? contactInfo.email.trim()
    : isValidEmail(school.schoolEmail)
      ? school.schoolEmail.trim()
      : isValidEmail(primaryAdminEmail)
        ? primaryAdminEmail.trim()
        : null;

  let emailSent = false;
  if (destinationEmail) {
    const baseUrl = (process.env.FRONTEND_URL || "https://qefashub.com").replace(/\/$/, "");
    const inquiriesUrl = `${baseUrl}/dashboard/admin/inquiries`;
    const htmlBody = buildSchoolInquiryEmailHtml({
      schoolName: school.name,
      senderName: trimmedName,
      senderEmail: normalizedEmail,
      senderPhone: trimmedPhone,
      subject: trimmedSubject,
      message: trimmedMessage,
      inquiriesUrl,
    });
    const textBody = [
      `New Website Inquiry for ${school.name}`,
      "",
      `From: ${trimmedName}`,
      `Email: ${normalizedEmail}`,
      `Phone: ${trimmedPhone || "Not provided"}`,
      `Subject: ${trimmedSubject}`,
      "",
      "Message:",
      trimmedMessage,
      "",
      `View in Admin Inquiries: ${inquiriesUrl}`,
    ].join("\n");

    const mailResult = await MailService.sendSchoolEmail({
      schoolId: school.id,
      to: destinationEmail,
      replyTo: normalizedEmail,
      fromName: `${school.name} Portal`,
      subject: `[${school.name}] ${trimmedSubject} from ${trimmedName}`,
      body: htmlBody,
      text: textBody,
      type: "WEBSITE_INQUIRY",
    });
    emailSent = mailResult.success;
  }

  return {
    inquiry,
    duplicate: false,
    emailSent,
  };
};

export const getInquiriesService = async (
  schoolId: string,
  page = 1,
  limit = 10,
) => {
  const resolvedId = (await resolveSchoolId(schoolId)) || schoolId;
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    withRetry(
      () =>
        prisma.inquiry.findMany({
          where: { schoolId: resolvedId },
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
        }),
      "school.getInquiriesService.findMany",
    ),
    withRetry(
      () =>
        prisma.inquiry.count({
          where: { schoolId: resolvedId },
        }),
      "school.getInquiriesService.count",
    ),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};
