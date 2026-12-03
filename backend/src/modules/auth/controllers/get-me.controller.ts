import { Request, Response } from "express";
import { handleError } from "../../../utils/error-handler";
import { getMeService } from "../services/get-me.service";

export const getMe = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userType = req.user?.userType;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const responseData = await getMeService(userId, userType);

    if (!responseData || !responseData.id) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      data: responseData,
    });
  } catch (error) {
    return handleError(res, error, "auth.getMe");
  }
};
