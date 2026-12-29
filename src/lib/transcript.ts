import type { SceneGraph } from "@/types/scene";

/**
 * Generates a clean, refreshable-Braille- and screen-reader-friendly plain-text
 * transcript of the analyzed chart or diagram so audio/musical experiences
 * always have a complete text alternative.
 */
export function buildAccessibleTranscript(scene: SceneGraph): string {
  const lines: string[] = [];

  lines.push(`${scene.title} (${scene.type.replace("_", " ")})`);
  lines.push("=".repeat(Math.min(60, scene.title.length + 12)));
  lines.push("");
  lines.push("Summary:");
  lines.push(scene.summary);

  if (scene.axes && (scene.axes.xLabel || scene.axes.yLabel)) {
    lines.push("");
    lines.push("Axes:");
    if (scene.axes.xLabel) {
      lines.push(
        `- Horizontal axis (X): ${scene.axes.xLabel}${
          scene.axes.xUnit ? ` (${scene.axes.xUnit})` : ""
        }`
      );
    }
    if (scene.axes.yLabel) {
      lines.push(
        `- Vertical axis (Y): ${scene.axes.yLabel}${
          scene.axes.yUnit ? ` (${scene.axes.yUnit})` : ""
        }`
      );
    }
  }

  if (scene.keyTakeaways.length > 0) {
    lines.push("");
    lines.push("Key Takeaways:");
    for (const tip of scene.keyTakeaways) {
      lines.push(`- ${tip}`);
    }
  }

  if (scene.series.length > 0) {
    for (const s of scene.series) {
      lines.push("");
      lines.push(`Data Series: ${s.name}`);
      if (s.description) lines.push(s.description);
      for (const pt of s.points) {
        lines.push(`- ${pt.label}: ${pt.valueText}`);
      }
    }
  }

  if (scene.regions.length > 0) {
    const map = new Map(scene.regions.map((r) => [r.id, r]));
    lines.push("");
    lines.push("Regions & Connections (Walkthrough Order):");
    const orderedIds =
      scene.tourOrder.length > 0
        ? scene.tourOrder
        : scene.regions.map((r) => r.id);

    orderedIds.forEach((id, idx) => {
      const r = map.get(id);
      if (!r) return;
      const val = r.value ? ` — Value: ${r.value}` : "";
      const targets = r.connectionsTo
        .map((tid) => map.get(tid)?.label)
        .filter(Boolean);
      const conn = targets.length > 0 ? ` | Connects to: ${targets.join(", ")}` : "";
      lines.push(
        `${idx + 1}. ${r.label} [${r.role.replace("_", " ")}]${val}. ${r.description}${conn}`
      );
    });
  }

  return lines.join("\n");
}

/**
 * Formats key takeaways as natural, easy-to-follow spoken text.
 */
export function buildTakeawaysSpeech(scene: SceneGraph): string {
  if (!scene.keyTakeaways || scene.keyTakeaways.length === 0) {
    return "No key takeaways were listed for this visual.";
  }
  const items = scene.keyTakeaways.map((tip, idx) => {
    const clean = tip.trim().replace(/[.]+$/, "");
    return `Takeaway ${idx + 1}: ${clean}.`;
  });
  return `Key takeaways. ${items.join(" ")}`;
}
