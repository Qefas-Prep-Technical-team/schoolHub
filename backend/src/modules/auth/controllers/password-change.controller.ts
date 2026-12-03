import { Request, Response } from "express";
import { handleError } from "../../../utils/error-handler";
import { changeOrSetUserPasswordService } from "../services/password-change.service";

export const changePassword = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userType = req.user?.userType;

    if (!userId || !userType) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string | null;
      newPassword: string;
    };

    const result = await changeOrSetUserPasswordService({
      userId,
      userType,
      currentPassword,
      newPassword,
    });

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "auth.changePassword");
  }
};
