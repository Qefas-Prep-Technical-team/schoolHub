import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { handleError } from "../../../utils/error-handler";
import { updateStudentSchoolDevicePreferenceService } from "../services/student-preference.service";

export const updateStudentSchoolDevicePreference = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = req.user?.id;
    const userType = req.user?.userType;

    if (!userId || userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only student accounts can configure school device access.",
      });
    }

    const { allowSchoolDeviceVerification } = req.body as {
      allowSchoolDeviceVerification: boolean;
    };

    const result = await updateStudentSchoolDevicePreferenceService(
      userId,
      allowSchoolDeviceVerification
    );

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.updateStudentPreference");
  }
};

