/**
 * Dynamic client-side test chart/diagram image generator.
 * Renders real high-DPI PNG images on HTML5 Canvas with fresh randomized numbers
 * so every test runs through the exact same dynamic pipeline (image -> Gemini API -> sonification)
 * with ZERO hardcoded analysis JSON!
 */

export type SampleKind = "line_chart" | "bar_chart" | "pie_chart" | "flowchart";

export interface GeneratedSample {
  kind: SampleKind;
  label: string;
  description: string;
  dataUrl: string;
  mimeType: "image/png";
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateSampleImage(kind: SampleKind): GeneratedSample {
  const width = 960;
  const height = 560;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // Clean crisp light background for maximum OCR/Vision accuracy & contrast
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  if (kind === "line_chart") {
    const scenarios = [
      { title: "Monthly Solar Energy Output (kWh)", unit: "kWh", color: "#0284C7", base: 240, swing: 180 },
      { title: "Average Daytime Temperature (°C)", unit: "°C", color: "#DC2626", base: 14, swing: 14 },
      { title: "Website Active Users (Thousands)", unit: "K", color: "#7C3AED", base: 30, swing: 35 },
    ];
    const s = pick(scenarios);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
    const values = months.map((_, i) => {
      const wave = Math.sin((i / (months.length - 1)) * Math.PI * (0.9 + Math.random() * 0.6));
      return Math.max(5, Math.round(s.base + wave * s.swing + randInt(-20, 25)));
    });
    const maxVal = Math.ceil((Math.max(...values) * 1.2) / 10) * 10;

    drawTitle(ctx, width, s.title);
    const pad = { left: 100, right: 60, top: 105, bottom: 90 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    drawAxes(ctx, pad, plotW, plotH, maxVal, s.unit, months);

    // Line area fill
    const coords = values.map((v, i) => ({
      x: pad.left + (i / (values.length - 1)) * plotW,
      y: pad.top + plotH - (v / maxVal) * plotH,
      v,
      m: months[i],
    }));

    ctx.beginPath();
    ctx.moveTo(coords[0].x, pad.top + plotH);
    for (const c of coords) ctx.lineTo(c.x, c.y);
    ctx.lineTo(coords[coords.length - 1].x, pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = `${s.color}1F`;
    ctx.fill();

    // Stroke line
    ctx.beginPath();
    coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Points + labels
    for (const c of coords) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();

      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${c.v}`, c.x, c.y - 16);
    }

    return {
      kind,
      label: "Random Line Chart",
      description: `Freshly generated line chart: ${s.title}`,
      dataUrl: canvas.toDataURL("image/png"),
      mimeType: "image/png",
    };
  }

  if (kind === "bar_chart") {
    const sets = [
      {
        title: "Quarterly Library Book Loans",
        labels: ["Fiction", "Science", "History", "Tech", "Arts", "Kids"],
        unit: "",
      },
      {
        title: "Weekly Transit Ridership (Thousands)",
        labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        unit: "K",
      },
    ];
    const s = pick(sets);
    const values = s.labels.map(() => randInt(25, 165));
    const maxVal = Math.ceil((Math.max(...values) * 1.18) / 20) * 20;
    const palette = ["#0EA5E9", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#F97316"];

    drawTitle(ctx, width, s.title);
    const pad = { left: 100, right: 60, top: 105, bottom: 90 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    drawAxes(ctx, pad, plotW, plotH, maxVal, s.unit, []);

    const slot = plotW / s.labels.length;
    const barW = slot * 0.58;

    s.labels.forEach((lbl, i) => {
      const v = values[i];
      const barH = (v / maxVal) * plotH;
      const x = pad.left + i * slot + (slot - barW) / 2;
      const y = pad.top + plotH - barH;

      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [8, 8, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${v}${s.unit}`, x + barW / 2, y - 10);

      ctx.fillStyle = "#334155";
      ctx.font = "600 16px system-ui, sans-serif";
      ctx.fillText(lbl, x + barW / 2, pad.top + plotH + 30);
    });

    return {
      kind,
      label: "Random Bar Chart",
      description: `Freshly generated bar chart: ${s.title}`,
      dataUrl: canvas.toDataURL("image/png"),
      mimeType: "image/png",
    };
  }

  if (kind === "pie_chart") {
    const sets = [
      {
        title: "Household Monthly Energy Share",
        labels: ["Heating", "Cooling", "Lighting", "Appliances", "Water"],
      },
      {
        title: "Annual Community Budget Allocation",
        labels: ["Education", "Health", "Transit", "Parks", "Housing"],
      },
    ];
    const s = pick(sets);
    const weights = s.labels.map(() => randInt(12, 48));
    const total = weights.reduce((a, b) => a + b, 0);
    const pcts = weights.map((w) => Math.round((w / total) * 100));
    const diff = 100 - pcts.reduce((a, b) => a + b, 0);
    pcts[0] += diff;

    const palette = ["#2563EB", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6"];
    drawTitle(ctx, width, s.title);

    const cx = 340;
    const cy = 315;
    const radius = 175;
    let angle = -Math.PI / 2;

    s.labels.forEach((lbl, i) => {
      const sliceAngle = (pcts[i] / 100) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle, angle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = palette[i];
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 4;
      ctx.stroke();

      const mid = angle + sliceAngle / 2;
      const lx = cx + Math.cos(mid) * (radius * 0.62);
      const ly = cy + Math.sin(mid) * (radius * 0.62);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 17px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (pcts[i] >= 8) {
        ctx.fillText(`${pcts[i]}%`, lx, ly);
      }
      angle += sliceAngle;
    });

    // Legend
    const legX = 590;
    let legY = 195;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    s.labels.forEach((lbl, i) => {
      ctx.fillStyle = palette[i];
      ctx.beginPath();
      ctx.roundRect(legX, legY - 12, 24, 24, 5);
      ctx.fill();

      ctx.fillStyle = "#0F172A";
      ctx.font = "600 19px system-ui, sans-serif";
      ctx.fillText(`${lbl} — ${pcts[i]}%`, legX + 38, legY);
      legY += 54;
    });

    return {
      kind,
      label: "Random Pie Chart",
      description: `Freshly generated pie chart: ${s.title}`,
      dataUrl: canvas.toDataURL("image/png"),
      mimeType: "image/png",
    };
  }

  // Flowchart diagram
  const flows = [
    {
      title: "Customer Support Ticket Workflow",
      start: "Ticket Received",
      step1: "AI Triage",
      decision: "Urgent?",
      yes: "Escalate Lead",
      no: "Auto Reply",
      end: "Resolved",
    },
    {
      title: "Online Order Processing Flow",
      start: "Order Placed",
      step1: "Verify Payment",
      decision: "In Stock?",
      yes: "Pack & Ship",
      no: "Notify Delay",
      end: "Delivered",
    },
  ];
  const f = pick(flows);
  drawTitle(ctx, width, f.title);

  // Start pill
  drawPill(ctx, 32, 250, 148, 68, f.start, "#0F766E");
  drawArrow(ctx, 180, 284, 218, 284);

  // Step box
  drawBox(ctx, 218, 250, 152, 68, f.step1, "#1D4ED8");
  drawArrow(ctx, 370, 284, 412, 284);

  // Decision diamond
  drawDiamond(ctx, 488, 284, 76, 66, f.decision, "#B45309");

  // Yes branch (top)
  drawArrowPath(ctx, [
    [488, 218],
    [488, 165],
    [594, 165],
  ]);
  drawTag(ctx, 536, 144, "Yes", "#059669");
  drawBox(ctx, 594, 130, 158, 70, f.yes, "#0369A1");

  // No branch (bottom)
  drawArrowPath(ctx, [
    [488, 350],
    [488, 405],
    [594, 405],
  ]);
  drawTag(ctx, 536, 428, "No", "#DC2626");
  drawBox(ctx, 594, 370, 158, 70, f.no, "#7C3AED");

  // Merge arrows to Resolved pill
  drawArrowPath(ctx, [
    [752, 165],
    [862, 165],
    [862, 248],
  ]);
  drawArrowPath(ctx, [
    [752, 405],
    [862, 405],
    [862, 320],
  ]);
  drawPill(ctx, 792, 250, 140, 68, f.end, "#15803D");

  return {
    kind,
    label: "Flowchart Diagram",
    description: `Freshly generated flowchart: ${f.title}`,
    dataUrl: canvas.toDataURL("image/png"),
    mimeType: "image/png",
  };
}

function drawTitle(ctx: CanvasRenderingContext2D, width: number, title: string) {
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, width / 2, 48);
}

function drawAxes(
  ctx: CanvasRenderingContext2D,
  pad: { left: number; right: number; top: number; bottom: number },
  plotW: number,
  plotH: number,
  maxVal: number,
  unit: string,
  xLabels: string[]
) {
  const ticks = 5;
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.fillStyle = "#475569";
  ctx.font = "500 15px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (let i = 0; i <= ticks; i++) {
    const val = Math.round((maxVal / ticks) * i);
    const y = pad.top + plotH - (i / ticks) * plotH;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + plotW, y);
    ctx.stroke();
    ctx.fillText(`${val}${unit}`, pad.left - 14, y);
  }

  // Axis lines
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + plotH);
  ctx.lineTo(pad.left + plotW, pad.top + plotH);
  ctx.stroke();

  if (xLabels.length > 0) {
    ctx.fillStyle = "#334155";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    xLabels.forEach((lbl, i) => {
      const x = pad.left + (i / (xLabels.length - 1)) * plotW;
      ctx.fillText(lbl, x, pad.top + plotH + 18);
    });
  }
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2);
}

function drawBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2);
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  text: string,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy);
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  drawArrowPath(ctx, [
    [x1, y1],
    [x2, y2],
  ]);
}

function drawArrowPath(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>) {
  if (pts.length < 2) return;
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();

  const [px, py] = pts[pts.length - 2];
  const [ex, ey] = pts[pts.length - 1];
  const angle = Math.atan2(ey - py, ex - px);
  const head = 12;
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(
    ex - head * Math.cos(angle - Math.PI / 6),
    ey - head * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    ex - head * Math.cos(angle + Math.PI / 6),
    ey - head * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
}

function drawTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string
) {
  ctx.fillStyle = color;
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}
