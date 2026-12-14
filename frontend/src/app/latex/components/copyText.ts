import { toast } from "react-toastify";

export async function copyText(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error("Could not copy. Select the text and copy it yourself.");
  }
}
