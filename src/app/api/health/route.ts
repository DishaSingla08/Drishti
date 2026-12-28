import { NextResponse } from "next/server";

export async function GET() {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  const hasServerKey = Boolean(
    envKey && envKey.length > 0 && envKey !== "your_gemini_api_key_here"
  );

  return NextResponse.json({
    hasServerKey,
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  });
}
