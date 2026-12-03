import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { handleError } from "../../../utils/error-handler";
import { createExamWithValidationService } from "../services/exam-create.service";
import type { CreateExamValidatedBody } from "../schemas/exam-create.schemas";

export const createExam = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({
        success: false,
        message: "Only admins and teachers can create exams",
      });
    }

    const data = await createExamWithValidationService(
      req.body as CreateExamValidatedBody,
      {
        userId: req.user.id,
        userType: req.user.userType,
        userSchoolId: req.user.schoolId,
      }
    );

    return res.status(201).json({
      success: true,
      message: "Exam created successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error, "exam.createExam");
  }
};

