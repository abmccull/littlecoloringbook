import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { APP_NAME } from "@littlecolorbook/shared";
import { getIntegrationStatus } from "@littlecolorbook/shared/env";

function secretsEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? process.env.INTERNAL_JOB_SECRET ?? null;
  const authorization = request.headers.get("authorization");
  const bearerToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  const includeIntegrations = Boolean(secret && bearerToken && secretsEqual(bearerToken, secret));

  return NextResponse.json({
    ok: true,
    service: APP_NAME,
    timestamp: new Date().toISOString(),
    ...(includeIntegrations ? { integrations: getIntegrationStatus() } : {}),
  });
}
