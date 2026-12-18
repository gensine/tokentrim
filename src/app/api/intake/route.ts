import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runPlainEnglishIntake } from "@/lib/intake/gemini-intake";
import { MAX_INTAKE_CHARS } from "@/lib/intake/intake-schema";
import { checkRateLimit } from "@/lib/security/guardrails";

const RequestBodySchema = z.object({
  description: z.string().max(MAX_INTAKE_CHARS + 200),
});

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`intake:${ip}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        fallbackToManual: true,
        message: `Too many AI extraction requests. Try again in ${rate.retryAfterSeconds}s or enter your workload manually below.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_input",
        fallbackToManual: true,
        message: "Invalid JSON request body. Please use the manual form below.",
      },
      { status: 400 }
    );
  }

  const parsed = RequestBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_input",
        fallbackToManual: true,
        message: "Please provide a valid plain-English workload description.",
      },
      { status: 400 }
    );
  }

  const result = await runPlainEnglishIntake(parsed.data.description);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: result.code,
        fallbackToManual: result.fallbackToManual,
        message: result.message,
      },
      { status: result.status }
    );
  }

  return NextResponse.json({
    ok: true,
    lines: result.lines,
    notes: result.notes,
  });
}
