<p align="center">
  <img src="public/drishti-logo.jpg" alt="Drishti — From pixels to perception." width="320" />
</p>

# Drishti — From Pixels to Perception

Drishti is an accessible desktop web application built for blind and low-vision users (optimized for **desktop + headphones with mouse & keyboard**). It bridges the gap between linear 1D screen readers/Braille and 2D visual charts, graphs, and diagrams by combining:

1. **Gemini Vision AI** — Dynamically reads any uploaded, pasted, or generated chart/diagram and extracts a spoken summary, key takeaways, axes, labeled regions with bounding boxes, ordered data series, and diagram connections.
2. **Spatial Musical Sonification (Web Audio API)** — Real-time synthesized audio (zero external sound files):
   - **Pitch (Vertical / Value):** Mapped to a pleasant pentatonic scale (or smooth continuous pitch).
   - **Stereo Panning (Horizontal):** Left ↔ Right position maps cleanly across headphones.
   - **Instrument Timbre:** Distinct voices for bars/data points (marimba pluck), diagram nodes/decisions (warm bell/Rhodes), pie slices (soft triad swell), edges/arrows (rising fifth), and borders (crisp tick).
   - **Live Pixel Contour Mode:** Samples real image contrast/edges on Canvas so even before configuring an API key, pointing or pressing `Space` plays real dynamic contours from the visual.
3. **Keyboard-First & Voice Control** — Smart Jump mode hops between regions/nodes with Arrow keys; Free Cursor mode glides smoothly across pixels; `Space` plays a guided musical Audio Tour; `Q` / `Shift+Q` asks follow-up questions by text or microphone.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your Google Gemini API key:
   - Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` (get one from [Google AI Studio](https://aistudio.google.com/apikey)), **OR**
   - Click **Set API Key** in the top bar to store a session-only key in your browser tab (`sessionStorage`).
3. Start the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) with headphones on.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play or stop the musical Audio Tour |
| `Arrow Keys` | Jump between regions (Smart Mode) or move audio cursor (Free Mode) |
| `Shift + Arrow` | Move cursor in larger steps in Free Mode |
| `Enter` | Speak full details and connections for the focused region |
| `M` | Toggle Smart Jump Mode / Free Cursor Mode |
| `S` | Read the AI summary aloud |
| `T` | Run Left → Center → Right headphone stereo test |
| `Q` / `Shift + Q` | Focus AI question box / ask with microphone |
| `V` | Toggle high-contrast region overlay |
| `Ctrl + V` | Paste any chart screenshot from your clipboard |
| `Esc` | Immediately silence all music and speech |
| `H` or `?` | Open keyboard shortcuts guide |
