import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { z } from "zod";
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  extractGeminiErrorMessage,
  resolveGeminiApiKey,
} from "@/lib/gemini";

const AskSchema = z.object({
  imageBase64: z.string().min(20).optional(),
  mimeType: z
    .enum(["image/png", "image/jpeg", "image/webp", "image/gif"])
    .optional(),
  sceneGraph: z.record(z.unknown()).optional(),
  question: z.string().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string(),
      })
    )
    .max(12)
    .optional(),
});

const ASK_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description:
        "Clear, concise, friendly spoken answer (1 to 4 sentences, no markdown bullets or asterisks) tailored for a blind user listening via text-to-speech.",
    },
    focusRegionId: {
      type: Type.STRING,
      description:
        "If the answer refers primarily to one specific region from the provided sceneGraph.regions list, provide its exact id so the interface can jump the audio cursor there and play its musical tone. Leave empty if no single region fits.",
    },
  },
  required: ["answer"],
};

export async function POST(req: Request) {
  const apiKey = resolveGeminiApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key configured. Add GEMINI_API_KEY in .env.local or paste your key in Settings to ask AI questions.",
        code: "NO_API_KEY",
      },
      { status: 400 }
    );
  }

  let body: z.infer<typeof AskSchema>;
  try {
    body = AskSchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { error: "Invalid question payload.", code: "BAD_REQUEST" },
      { status: 400 }
    );
  }

  const parts: Array<
    { inlineData: { mimeType: string; data: string } } | { text: string }
  > = [];

  if (body.imageBase64) {
    const cleanBase64 = body.imageBase64
      .replace(/^data:[^;]+;base64,/, "")
      .trim();
    parts.push({
      inlineData: {
        mimeType: body.mimeType || "image/png",
        data: cleanBase64,
      },
    });
  }

  const historyText =
    body.history && body.history.length > 0
      ? `Recent conversation:\n${body.history
          .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.text}`)
          .join("\n")}\n\n`
      : "";

  const sceneSummary = body.sceneGraph
    ? `Structured Scene Graph JSON:\n${JSON.stringify(body.sceneGraph)}\n\n`
    : "";

  parts.push({
    text: [
      "You are ChordSight, a friendly accessibility assistant helping a blind user understand the attached chart, graph, or diagram through headphones.",
      "Answer strictly in plain, natural spoken English (no markdown formatting, no asterisks, no bullet dashes). Mention spatial directions naturally when helpful (e.g., 'on the left', 'near the top right', 'connected forward to').",
      sceneSummary,
      historyText,
      `User question: ${body.question}`,
    ]
      .filter(Boolean)
      .join("\n"),
  });

  try {
    const ai = createGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: DEFAULT_GEMINI_MODEL,
      contents: parts,
      config: {
        responseMimeType: "application/json",
        responseSchema: ASK_RESPONSE_SCHEMA,
        temperature: 0.25,
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "Gemini returned an empty answer.", code: "EMPTY_RESPONSE" },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(text) as {
      answer?: string;
      focusRegionId?: string;
    };

    return NextResponse.json({
      answer:
        parsed.answer?.trim() || "I could not generate an answer for that.",
      focusRegionId:
        parsed.focusRegionId && parsed.focusRegionId.trim().length > 0
          ? parsed.focusRegionId.trim()
          : null,
    });
  } catch (err) {
    const info = extractGeminiErrorMessage(err);
    return NextResponse.json(
      { error: info.message, code: info.code },
      { status: info.status }
    );
  }
}
