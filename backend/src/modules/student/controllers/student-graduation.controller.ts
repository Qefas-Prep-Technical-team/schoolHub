import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { handleError } from "../../../utils/error-handler";
import { ungraduateStudentService } from "../services/student-graduation.service";

export const ungraduateStudent = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userType = req.user?.userType;

    if (!userId || (userType !== UserRole.ADMIN && userType !== "SUPER_ADMIN")) {
      return res.status(403).json({
        success: false,
        message: "Only school administrators can reverse student graduation.",
      });
    }

    const studentId = req.params.id as string;
    const { classId, reason } = req.body as {
      classId?: string | null;
      reason?: string;
    };

    const result = await ungraduateStudentService({
      studentId,
      adminId: userId,
      fallbackSchoolId: req.user?.schoolId,
      classId,
      reason,
    });

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "student.ungraduateStudent");
  }
};

