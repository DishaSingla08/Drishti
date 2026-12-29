import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { z } from "zod";
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  extractGeminiErrorMessage,
  resolveGeminiApiKey,
} from "@/lib/gemini";
import type {
  ChartType,
  NormalizedBox,
  RegionRole,
  SceneGraph,
  SceneRegion,
} from "@/types/scene";

const RequestSchema = z.object({
  imageBase64: z.string().min(20),
  mimeType: z
    .enum(["image/png", "image/jpeg", "image/webp", "image/gif"])
    .default("image/png"),
  hint: z.string().max(400).optional(),
});

const VALID_TYPES = new Set<ChartType>([
  "line_chart",
  "bar_chart",
  "pie_chart",
  "scatter_plot",
  "flowchart",
  "architecture_diagram",
  "org_chart",
  "other",
]);

const VALID_ROLES = new Set<RegionRole>([
  "bar",
  "data_point",
  "line",
  "slice",
  "node",
  "decision",
  "start_end",
  "edge",
  "title",
  "axis",
  "legend",
  "other",
]);

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    type: {
      type: Type.STRING,
      description:
        "One of: line_chart, bar_chart, pie_chart, scatter_plot, flowchart, architecture_diagram, org_chart, other",
    },
    title: {
      type: Type.STRING,
      description: "Concise title of the chart or diagram.",
    },
    summary: {
      type: Type.STRING,
      description:
        "Clear, natural 2-4 sentence spoken overview designed for a blind listener. State what the visual shows, the main trend or flow, and the highest/lowest or start/end highlights.",
    },
    keyTakeaways: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "3 to 5 crisp, factual bullet insights spoken aloud cleanly without markdown symbols.",
    },
    axes: {
      type: Type.OBJECT,
      properties: {
        xLabel: { type: Type.STRING },
        yLabel: { type: Type.STRING },
        xUnit: { type: Type.STRING },
        yUnit: { type: Type.STRING },
        yMin: { type: Type.STRING },
        yMax: { type: Type.STRING },
      },
    },
    regions: {
      type: Type.ARRAY,
      description:
        "Key interactive regions located accurately on the image so a blind user can point at or jump between them and hear their position and meaning. Include bars, peaks/points, pie slices, flowchart nodes, decision diamonds, title, and axes where visible.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Unique short snake_case id like r1, r2, node_start.",
          },
          label: {
            type: Type.STRING,
            description: "Short spoken name of the region.",
          },
          role: {
            type: Type.STRING,
            description:
              "One of: bar, data_point, line, slice, node, decision, start_end, edge, title, axis, legend, other",
          },
          description: {
            type: Type.STRING,
            description:
              "Helpful spoken explanation of what this element represents and any notable details.",
          },
          value: {
            type: Type.STRING,
            description: "Exact or approximate value/percentage if applicable.",
          },
          valueNormalized: {
            type: Type.NUMBER,
            description:
              "Relative magnitude from 0.0 (lowest) to 1.0 (highest) used to map musical pitch.",
          },
          box_2d: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description:
              "Tight bounding box [ymin, xmin, ymax, xmax] scaled from 0 to 1000 matching the image pixels exactly.",
          },
          connectionsTo: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "For diagrams/flowcharts, list the IDs of other regions this region connects/points to.",
          },
        },
        required: ["id", "label", "role", "description", "box_2d"],
      },
    },
    series: {
      type: Type.ARRAY,
      description:
        "For quantitative charts (line, bar, scatter, pie), provide ordered data points so musical playback can sweep smoothly through the values from left to right (or largest to smallest for pie).",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          points: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                xNorm: {
                  type: Type.NUMBER,
                  description:
                    "Horizontal position on the image from 0.0 (far left) to 1.0 (far right).",
                },
                yNorm: {
                  type: Type.NUMBER,
                  description:
                    "Relative data height from 0.0 (minimum value / bottom) to 1.0 (maximum value / top).",
                },
                valueText: {
                  type: Type.STRING,
                  description: "Spoken value text including unit if shown.",
                },
              },
              required: ["label", "xNorm", "yNorm", "valueText"],
            },
          },
        },
        required: ["name", "points"],
      },
    },
    tourOrder: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Ordered list of region IDs for the clearest guided audio walkthrough (left-to-right for charts, start-to-end logical flow for diagrams).",
    },
    suggestedQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "3 short follow-up questions a blind user might want to ask about this specific graphic.",
    },
  },
  required: [
    "type",
    "title",
    "summary",
    "keyTakeaways",
    "regions",
    "series",
    "tourOrder",
  ],
};

function clamp01(value: unknown, fallback = 0): number {
  const num = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.min(1, num));
}

function convertBox2d(box2d: unknown): NormalizedBox {
  if (!Array.isArray(box2d) || box2d.length !== 4) {
    return { x: 0.1, y: 0.1, w: 0.2, h: 0.2 };
  }
  const [rawYmin, rawXmin, rawYmax, rawXmax] = box2d.map((n) =>
    typeof n === "number" && Number.isFinite(n) ? n : 0
  );

  // Gemini natively outputs 0..1000 coordinates, handle 0..1 defensively too
  const maxVal = Math.max(rawYmin, rawXmin, rawYmax, rawXmax);
  const scale = maxVal > 1.5 ? 1000 : 1;

  const y1 = clamp01(Math.min(rawYmin, rawYmax) / scale);
  const y2 = clamp01(Math.max(rawYmin, rawYmax) / scale);
  const x1 = clamp01(Math.min(rawXmin, rawXmax) / scale);
  const x2 = clamp01(Math.max(rawXmin, rawXmax) / scale);

  return {
    x: x1,
    y: y1,
    w: Math.max(0.025, Math.min(1 - x1, x2 - x1)),
    h: Math.max(0.025, Math.min(1 - y1, y2 - y1)),
  };
}

export async function POST(req: Request) {
  const apiKey = resolveGeminiApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key configured. Add GEMINI_API_KEY in .env.local or paste your key in Settings to enable full AI descriptions and region mapping.",
        code: "NO_API_KEY",
      },
      { status: 400 }
    );
  }

  let body: z.infer<typeof RequestSchema>;
  try {
    const json = await req.json();
    body = RequestSchema.parse(json);
  } catch {
    return NextResponse.json(
      { error: "Invalid image upload payload.", code: "BAD_REQUEST" },
      { status: 400 }
    );
  }

  // Strip data URL prefix if client included it
  const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, "").trim();

  const prompt = [
    "You are an expert accessibility guide creating a spatial audio map of a chart, graph, or diagram for a blind person using stereo headphones and a keyboard/mouse.",
    "Analyze the provided image carefully and accurately. Do NOT invent numbers that aren't supported by the visual; if a value is approximate, clearly say 'about'.",
    "Place every region bounding box `box_2d` as [ymin, xmin, ymax, xmax] (0 to 1000) strictly around the actual colored visual element itself:",
    "- Bar charts: wrap ONLY the solid colored bar rectangle from its exact colored top edge down to the X-axis baseline (do NOT include the floating number above the bar or the label below it).",
    "- Pie charts: wrap ONLY that colored wedge from its center vertex out to its outer curved arc edge (do NOT include the legend text).",
    "- Line/scatter charts: put small tight boxes directly centered on each plotted data point dot/peak.",
    "- Flowcharts/diagrams: wrap ONLY the full colored box, pill, or diamond shape.",
    "- Title/legend: wrap tightly around the text block.",
    "Aim for 5 to 18 useful, distinct regions (skip clutter or tiny duplicate ticks). For line/bar/scatter charts, populate `series` with ordered data points from left to right where `yNorm` = 0 at the bottom/lowest value and 1 at the top/highest value.",
    "For flowcharts/architecture/org diagrams, populate `connectionsTo` carefully using exact region IDs so a blind user can trace how boxes connect, and order `tourOrder` from entry point to outcome.",
    body.hint ? `Additional user context: ${body.hint}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const ai = createGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: DEFAULT_GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            mimeType: body.mimeType,
            data: cleanBase64,
          },
        },
        { text: prompt },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_RESPONSE_SCHEMA,
        temperature: 0,
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        {
          error: "Gemini returned an empty response. Please try again.",
          code: "EMPTY_RESPONSE",
        },
        { status: 502 }
      );
    }

    const raw = JSON.parse(text) as Record<string, unknown>;
    const rawType = typeof raw.type === "string" ? raw.type : "other";
    const type: ChartType = VALID_TYPES.has(rawType as ChartType)
      ? (rawType as ChartType)
      : "other";

    const rawRegions = Array.isArray(raw.regions) ? raw.regions : [];
    const seenIds = new Set<string>();
    const regions: SceneRegion[] = rawRegions.map((item, idx) => {
      const r = (item ?? {}) as Record<string, unknown>;
      let id =
        typeof r.id === "string" && r.id.trim().length > 0
          ? r.id.trim()
          : `r${idx + 1}`;
      if (seenIds.has(id)) {
        id = `${id}_${idx + 1}`;
      }
      seenIds.add(id);

      const roleRaw = typeof r.role === "string" ? r.role : "other";
      const role: RegionRole = VALID_ROLES.has(roleRaw as RegionRole)
        ? (roleRaw as RegionRole)
        : "other";

      const box = convertBox2d(r.box_2d ?? r.box2d);
      const fallbackNorm = clamp01(1 - (box.y + box.h / 2));

      return {
        id,
        label:
          typeof r.label === "string" && r.label.trim().length > 0
            ? r.label.trim()
            : `Region ${idx + 1}`,
        role,
        description:
          typeof r.description === "string" ? r.description.trim() : "",
        value:
          typeof r.value === "string" && r.value.trim().length > 0
            ? r.value.trim()
            : undefined,
        valueNormalized:
          typeof r.valueNormalized === "number" &&
          Number.isFinite(r.valueNormalized)
            ? clamp01(r.valueNormalized)
            : fallbackNorm,
        box,
        connectionsTo: Array.isArray(r.connectionsTo)
          ? r.connectionsTo.filter((c): c is string => typeof c === "string")
          : [],
      };
    });

    // Keep only valid connection IDs
    for (const region of regions) {
      region.connectionsTo = region.connectionsTo.filter((targetId) =>
        seenIds.has(targetId)
      );
    }

    const rawSeries = Array.isArray(raw.series) ? raw.series : [];
    const series = rawSeries
      .map((s) => {
        const obj = (s ?? {}) as Record<string, unknown>;
        const rawPoints = Array.isArray(obj.points) ? obj.points : [];
        const points = rawPoints
          .map((p) => {
            const pt = (p ?? {}) as Record<string, unknown>;
            return {
              label:
                typeof pt.label === "string" ? pt.label.trim() : "Point",
              xNorm: clamp01(pt.xNorm, 0.5),
              yNorm: clamp01(pt.yNorm, 0.5),
              valueText:
                typeof pt.valueText === "string" ? pt.valueText.trim() : "",
            };
          })
          .sort((a, b) => a.xNorm - b.xNorm);
        return {
          name:
            typeof obj.name === "string" && obj.name.trim().length > 0
              ? obj.name.trim()
              : "Series",
          description:
            typeof obj.description === "string" ? obj.description.trim() : "",
          points,
        };
      })
      .filter((s) => s.points.length > 0);

    const rawTour = Array.isArray(raw.tourOrder) ? raw.tourOrder : [];
    const validTour = rawTour.filter(
      (id): id is string => typeof id === "string" && seenIds.has(id)
    );
    const tourOrder =
      validTour.length > 0
        ? validTour
        : regions
            .filter(
              (r) =>
                r.role !== "axis" &&
                r.role !== "legend" &&
                r.role !== "edge"
            )
            .sort((a, b) => a.box.x - b.box.x)
            .map((r) => r.id);

    const sceneGraph: SceneGraph = {
      type,
      title:
        typeof raw.title === "string" && raw.title.trim().length > 0
          ? raw.title.trim()
          : "Analyzed Visual",
      summary:
        typeof raw.summary === "string" && raw.summary.trim().length > 0
          ? raw.summary.trim()
          : "Visual analysis completed.",
      keyTakeaways: Array.isArray(raw.keyTakeaways)
        ? raw.keyTakeaways
            .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            .map((t) => t.trim())
        : [],
      axes:
        raw.axes && typeof raw.axes === "object"
          ? (raw.axes as SceneGraph["axes"])
          : undefined,
      regions,
      series,
      tourOrder,
      suggestedQuestions: Array.isArray(raw.suggestedQuestions)
        ? raw.suggestedQuestions
            .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
            .slice(0, 4)
        : [
            "What is the highest or most important point?",
            "Walk me through this step by step from left to right.",
            "Are there any unusual dips, outliers, or branches?",
          ],
      modelUsed: DEFAULT_GEMINI_MODEL,
      analyzedAt: new Date().toISOString(),
    };

    return NextResponse.json({ sceneGraph });
  } catch (err) {
    const info = extractGeminiErrorMessage(err);
    return NextResponse.json(
      { error: info.message, code: info.code },
      { status: info.status }
    );
  }
}
