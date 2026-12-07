import { useEffect, useState } from "react";

import numericFontData from "../assets/fonts/Nasalization MonoNumeric.otf";
import labelFontData from "../assets/fonts/Nasalization Rg.otf";

const FALLBACK_FONT_FAMILY = '"Cascadia Code", "IBM Plex Mono", monospace';
const fonts = {
  label: { family: "RAD Nasalization", data: labelFontData },
  numeric: { family: "RAD Nasalization MonoNumeric", data: numericFontData },
} as const;
type FontKind = keyof typeof fonts;
const fontLoads = new WeakMap<Document, Partial<Record<FontKind, Promise<void>>>>();

export async function loadBundledFont(doc: Document, kind: FontKind): Promise<void> {
  let documentFonts = fontLoads.get(doc);
  if (!documentFonts) {
    documentFonts = {};
    fontLoads.set(doc, documentFonts);
  }
  const existing = documentFonts[kind];
  if (existing) {
    await existing;
    return;
  }
  const load = (async () => {
    const { family, data } = fonts[kind];
    const font = await new FontFace(family, `url("${data}")`).load();
    doc.fonts.add(font);
  })();
  documentFonts[kind] = load;
  try {
    await load;
  } catch (error) {
    delete documentFonts[kind];
    throw error;
  }
}

export function useBundledFont(doc: Document, kind: FontKind): string {
  const [ready, setReady] = useState<{ doc: Document; kind: FontKind }>();
  useEffect(() => {
    let active = true;
    loadBundledFont(doc, kind).then(
      () => {
        if (active) {
          setReady({ doc, kind });
        }
      },
      (error: unknown) => {
        console.error(`Failed to load bundled ${fonts[kind].family} font:`, error);
      },
    );
    return () => {
      active = false;
    };
  }, [doc, kind]);
  return ready?.doc === doc && ready.kind === kind
    ? `"${fonts[kind].family}", ${FALLBACK_FONT_FAMILY}`
    : FALLBACK_FONT_FAMILY;
}
