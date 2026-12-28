"use client";

import { useEffect, useRef } from "react";
import type { AudioSettings } from "@/types/scene";
import { sonification } from "@/lib/sonification";
import { speakText } from "@/lib/speech";

interface VoiceNavigatorProps {
  settings: AudioSettings;
  onAnnounce: (msg: string) => void;
  /** Timestamp (performance.now() ms) before which automatic focus speech is suppressed so summaries aren't cut off */
  suppressUntilRef?: React.MutableRefObject<number>;
}

const SECTION_LABELS: Record<string, string> = {
  "audio-controls": "Audio and Display Controls",
  "chart-explorer": "Interactive Chart Explorer",
  "ai-description": "AI Description and Data Table",
  "ask-question": "Ask Gemini Questions",
};

export function getAccessibleElementName(el: HTMLElement): string {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() || "")
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    const labelText = label?.textContent?.trim();
    if (labelText) return labelText;
  }

  const textContent = el.textContent?.replace(/\s+/g, " ").trim();
  if (textContent) return textContent;

  const placeholder = el.getAttribute("placeholder")?.trim();
  if (placeholder) return placeholder;

  const alt = el.getAttribute("alt")?.trim();
  if (alt) return alt;

  return "";
}

function getSectionName(el: HTMLElement): string | null {
  const landmark = el.closest(
    "header, nav, footer, [role='dialog'], section[id], #chart-explorer"
  ) as HTMLElement | null;
  if (!landmark) return null;

  if (landmark.id && SECTION_LABELS[landmark.id]) {
    return SECTION_LABELS[landmark.id];
  }

  const ariaLabel = landmark.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = landmark.getAttribute("aria-labelledby");
  if (labelledBy) {
    const heading = document.getElementById(labelledBy);
    if (heading?.textContent?.trim()) return heading.textContent.trim();
  }

  const tag = landmark.tagName.toLowerCase();
  if (tag === "header") return "Top header";
  if (tag === "footer") return "Footer";
  if (tag === "nav") return "Navigation";
  return null;
}

export function describeElementForSpeech(el: HTMLElement): string {
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute("role")?.toLowerCase();
  const inputType = el.getAttribute("type")?.toLowerCase();
  const name = getAccessibleElementName(el);

  if (!name) return "";

  let kind = "";
  if (tag === "button" || role === "button") kind = "button";
  else if (tag === "a") kind = "link";
  else if (tag === "input" && inputType === "range") kind = "slider";
  else if (tag === "input" && inputType === "password") kind = "password field";
  else if (tag === "input" || tag === "textarea") kind = "text box";
  else if (role === "dialog") kind = "dialog";
  else if (el.id === "chart-explorer") kind = "";

  // Live state
  const states: string[] = [];
  const pressed = el.getAttribute("aria-pressed");
  if (pressed === "true") states.push("on");
  if (el.getAttribute("aria-current") === "true") states.push("selected");
  if ((el as HTMLButtonElement).disabled) states.push("disabled");

  if (tag === "input" && inputType === "range") {
    const vt = el.getAttribute("aria-valuetext");
    if (vt) states.push(vt);
    else states.push((el as HTMLInputElement).value);
  }

  // Short helpful interaction hint on key interactive types
  let hint = "";
  if (el.id === "chart-explorer") {
    hint = "Use Arrow keys to explore, N and P to step through regions, or Space for the musical tour.";
  } else if (tag === "input" && inputType === "range") {
    hint = "Use Left and Right Arrow keys to adjust.";
  } else if (el.id === "ai-question-input") {
    hint = "Type your question and press Enter.";
  }

  const parts = [
    name,
    kind,
    states.length > 0 ? states.join(", ") : "",
    hint,
  ].filter(Boolean);

  return parts.join(". ");
}

/**
 * Returns a sorted list of visible tabbable elements on the page so the
 * "Where Am I?" (I) command can tell a blind user what comes before (Shift+Tab)
 * and after (Tab) their current focus.
 */
export function getTabbableElements(): HTMLElement[] {
  const selector =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  return nodes.filter((el) => {
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 || el.classList.contains("skip-link");
  });
}

export function describeCurrentLocation(): string {
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) {
    return "Focus is at the top of the page. Press Tab to move through controls, E to jump to the chart, or H for keyboard shortcuts.";
  }

  const section = getSectionName(active);
  const current = describeElementForSpeech(active) || "current item";
  const list = getTabbableElements();
  const idx = list.indexOf(active);

  const bits: string[] = [];
  if (section) bits.push(`You are in ${section}.`);
  bits.push(`Focused on: ${current}.`);

  if (idx !== -1) {
    if (idx + 1 < list.length) {
      const nextName = getAccessibleElementName(list[idx + 1]);
      if (nextName) bits.push(`Press Tab for next: ${nextName}.`);
    }
    if (idx - 1 >= 0) {
      const prevName = getAccessibleElementName(list[idx - 1]);
      if (prevName) bits.push(`Press Shift+Tab for previous: ${prevName}.`);
    }
  }

  return bits.join(" ");
}

/**
 * Built-in browser Voice Navigation Guide.
 * Speaks the name, role, state, and section whenever focus moves via Tab or keyboard,
 * plus plays a subtle stereo focus tick so users without NVDA/JAWS can navigate freely.
 */
export function VoiceNavigator({
  settings,
  onAnnounce,
  suppressUntilRef,
}: VoiceNavigatorProps) {
  const settingsRef = useRef(settings);
  const lastSectionRef = useRef<string | null>(null);
  const lastSpokenRef = useRef<{ el: HTMLElement | null; time: number }>({
    el: null,
    time: 0,
  });

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const s = settingsRef.current;
      if (!s.voiceGuide || s.muted) return;

      const target = e.target as HTMLElement | null;
      if (!target || target === document.body) return;

      const now = performance.now();
      if (suppressUntilRef && now < suppressUntilRef.current) {
        return;
      }

      // Avoid double-speaking if the same element re-fires immediately
      if (
        lastSpokenRef.current.el === target &&
        now - lastSpokenRef.current.time < 180
      ) {
        return;
      }
      lastSpokenRef.current = { el: target, time: now };

      const description = describeElementForSpeech(target);
      if (!description) return;

      // Spatial subtle focus tick based on horizontal screen position
      const rect = target.getBoundingClientRect();
      const xNorm =
        window.innerWidth > 0
          ? Math.max(0, Math.min(1, (rect.left + rect.width / 2) / window.innerWidth))
          : 0.5;
      sonification.playFocusTick(xNorm, s);

      // Announce section ONLY when entering a new section (just like NVDA/VoiceOver)
      const section = getSectionName(target);
      let phrase = description;
      if (section && section !== lastSectionRef.current) {
        lastSectionRef.current = section;
        phrase = `${section}. ${description}`;
      }

      onAnnounce(phrase);
      speakText(phrase, s, { interrupt: true });
    };

    document.addEventListener("focusin", handleFocusIn, true);
    return () => {
      document.removeEventListener("focusin", handleFocusIn, true);
    };
  }, [onAnnounce, suppressUntilRef]);

  return null;
}
