import { Request, Response } from "express";
import { z } from "zod";
import { handleError } from "../../../utils/error-handler";
import { validateAdminSchoolAccess } from "../services/school-access.service";
import {
  getSchoolLandingPageService,
  getSchoolLandingPageBySubdomainService,
  updateSchoolLandingPageService,
  submitInquiryService,
  getInquiriesService,
} from "../services/school-billing-landing.service";

const submitInquirySchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(200),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  subject: z.string().trim().max(160).optional().or(z.literal("")),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(4000),
});

export const getSchoolLandingPage = async (req: Request, res: Response) => {
  try {
    const { schoolId } = req.params;
    if (!schoolId) {
      return res
        .status(400)
        .json({ success: false, message: "schoolId is required" });
    }

    if (!validateAdminSchoolAccess(req, schoolId as string)) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const data = await getSchoolLandingPageService(schoolId as string);
    return res.status(200).json({ success: true, data });
  } catch (error: unknown) {
    return handleError(res, error, "school.getSchoolLandingPage");
  }
};

export const getSchoolLandingPageBySubdomain = async (
  req: Request,
  res: Response,
) => {
  try {
    const { subdomain } = req.params;
    if (!subdomain) {
      return res
        .status(400)
        .json({ success: false, message: "subdomain is required" });
    }

    const data = await getSchoolLandingPageBySubdomainService(
      subdomain as string,
    );
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: "School not found for subdomain" });
    }

    return res.status(200).json({ success: true, data });
  } catch (error: unknown) {
    return handleError(res, error, "school.getSchoolLandingPageBySubdomain");
  }
};

export const updateSchoolLandingPage = async (req: Request, res: Response) => {
  try {
    const { schoolId } = req.params;
    const updateData = req.body;

    if (!schoolId) {
      return res
        .status(400)
        .json({ success: false, message: "schoolId is required" });
    }

    if (!validateAdminSchoolAccess(req, schoolId as string)) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const data = await updateSchoolLandingPageService(
      schoolId as string,
      updateData,
    );
    return res.status(200).json({ success: true, data });
  } catch (error: unknown) {
    return handleError(res, error, "school.updateSchoolLandingPage");
  }
};

export const submitInquiry = async (req: Request, res: Response) => {
  try {
    const { subdomain } = req.params;
    if (!subdomain || typeof subdomain !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "School subdomain is required" });
    }

    const parsed = submitInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Invalid inquiry details";
      return res.status(400).json({ success: false, message: firstError });
    }

    const result = await submitInquiryService({
      subdomain,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || undefined,
      subject: parsed.data.subject || undefined,
      message: parsed.data.message,
    });

    if (!result) {
      return res
        .status(404)
        .json({ success: false, message: "School not found" });
    }

    return res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: result.emailSent
        ? "Inquiry sent to the school successfully."
        : "Inquiry saved to the school portal.",
      data: result.inquiry,
      emailSent: result.emailSent,
      duplicate: result.duplicate,
    });
  } catch (error: unknown) {
    return handleError(res, error, "school.submitInquiry");
  }
};

export const getInquiries = async (req: Request, res: Response) => {
  try {
    const { schoolId } = req.params;
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 10;

    if (!schoolId) {
      return res
        .status(400)
        .json({ success: false, message: "schoolId is required" });
    }

    if (!validateAdminSchoolAccess(req, schoolId as string)) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const result = await getInquiriesService(schoolId as string, page, limit);

    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error: unknown) {
    return handleError(res, error, "school.getInquiries");
  }
};

