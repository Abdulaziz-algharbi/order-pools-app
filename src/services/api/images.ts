import { request } from "@/lib/http";
import { type SignedUpload, type UploadOptions, uploadToCloudinary } from "@/lib/cloudinary";
import type { UploadedImage } from "@/types/domain";

/** What an image is for — the backend signs each into its own folder. */
export type ImagePurpose = "offer" | "profile";

const SIGNATURE_PATHS: Record<ImagePurpose, string> = {
  offer: "/uploads/offer-image/signature",
  profile: "/uploads/profile-image/signature",
};

export async function getUploadSignature(purpose: ImagePurpose): Promise<SignedUpload> {
  return request<SignedUpload>(SIGNATURE_PATHS[purpose], { method: "POST" });
}

/**
 * Uploads one image file straight to Cloudinary (signed by the backend
 * for the signed-in user) and returns it ready to attach: pass the result
 * in an offer's `images` or as `profileImage`. Nothing is saved on our
 * side until that offer or profile is.
 */
export async function uploadImage(
  file: File,
  purpose: ImagePurpose,
  options?: UploadOptions,
): Promise<UploadedImage> {
  const signed = await getUploadSignature(purpose);
  return uploadToCloudinary(signed, file, options);
}
