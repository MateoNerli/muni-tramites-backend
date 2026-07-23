import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { env } from "../config/env";

export const s3 = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
});

export const BUCKET = env.S3_BUCKET;

export async function uploadTramiteAttachment(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
}): Promise<string> {
  const extension = params.originalName.includes(".")
    ? params.originalName.split(".").pop()
    : undefined;
  const key = `tramites/${randomUUID()}${extension ? `.${extension}` : ""}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: params.buffer,
      ContentType: params.mimeType,
    }),
  );

  return key;
}

export async function getPresignedDownloadUrl(
  key: string,
  fileName: string,
  expiresInSeconds = 60,
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(fileName)}"`,
  });
  return getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
}
