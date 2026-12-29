import { asset } from "@/lib/preview";
import { sampleShowcase } from "./sample";
import type { TemplateId } from "./schema";

export const DEMO_CASE_TEMPLATES = ["signal", "pressbook", "field-journal", "title-sequence", "daylight"] as const;
export function hasDemoCase(id: string): id is (typeof DEMO_CASE_TEMPLATES)[number] {
  return DEMO_CASE_TEMPLATES.some(template => template === id);
}

/** Full-page fictional demos only. Keep the editor and saved drafts free of sample media. */
export function demoPortfolio(id: TemplateId) {
  const doc = sampleShowcase(id);
  if (!hasDemoCase(id)) return doc;
  if (id === "signal" || id === "pressbook") {
    doc.theme.videoBackground = id === "signal" ? "aurora" : "sunset";
    doc.theme.videoPlayback = id === "signal" ? "scroll" : "loop";
  }
  const ledger = doc.projects.find(p => p.id === "ledger");
  if (ledger) {
    ledger.imageUrl = asset("/ledger-volume.svg");
    ledger.gallery = [asset("/ledger-audit.svg")];
    ledger.previewVideo = asset("/ledger-demo.mp4");
    ledger.previewTitle = "Transaction volume";
    ledger.previewPoster = asset("/ledger-volume.svg");
    ledger.previewCaptions = "WEBVTT\n\n00:00.000 --> 00:01.650\nThe monthly transaction chart begins to fill.\n\n00:01.650 --> 00:03.950\nThe chart reaches 82,160 transactions.\n";
    ledger.previewChapters = [{ time: 0, title: "Overview" }, { time: 1.65, title: "Volume rises" }, { time: 3.2, title: "Monthly total" }];
    ledger.videoGallery = [{ title: "Audit history", url: asset("/ledger-audit.mp4"), poster: asset("/ledger-audit.svg") }];
    ledger.caseStudy = {
      challenge: "A payment timed out. The client retried it, and the ledger recorded two credits. The support team could see the balance, but they couldn’t explain which request had changed it.",
      approach: "I gave each payment a stable reference and recorded its debit and credit together in a single database transaction. A retry with the same reference returns the original receipt.\n\nFor support, I built a chronological view that shows the balance after each entry. The chart above shows activity by day. The audit log below follows one account.",
      outcome: "In a replay of the timeout scenario, both requests returned the same receipt and the account showed one credit. Support could trace the change without asking an engineer to query the database.",
    };
  }
  if (id === "field-journal" || id === "title-sequence" || id === "daylight") {
    doc.theme.depth3d = true;
    const trace = doc.projects.find(project => project.id === "trace");
    if (trace) {
      trace.imageUrl = asset("/tracepaper-sample.webp");
    }
  }
  if (id === "daylight") {
    const lamp = doc.projects[0];
    if (lamp) {
      doc.projects.splice(1, 0, {
        ...lamp,
        id: "orbit-lamp",
        title: "Orbit Lamp",
        description: "A compact desk lamp with two concentric shades around a green glass globe.",
        tech: ["3D modeling", "Product design"],
        model: {
          url: asset("/orbit-lamp-motion.glb"),
          name: "Orbit Lamp",
          lighting: { color: "#ffcc8b", key: 3.5, fill: 1.6, ambient: 1.6, background: "#233638" },
          hotspots: [
            { mesh: 4, point: [0.16, 0.11, 0.35], title: "Glass globe", description: "The translucent green globe softens the light and sits between the two rings." },
            { mesh: 0, point: [0.23, 0.08, 0.65], title: "Weighted base", description: "A wide, low base keeps the lamp stable while the upper assembly stays visually light." },
          ],
        },
        imageUrl: "",
        gallery: [],
        url: "",
        repoUrl: "",
        previewVideo: undefined,
        previewPoster: undefined,
        previewCaptions: undefined,
        previewChapters: undefined,
        videoGallery: [],
        caseStudy: {
          challenge: "Design a desk light that feels like a small object even when viewed from across the room.",
          approach: "Two thin metal rings frame the glass globe. A low, wide base carries the visual weight and balances the open upper half.",
          outcome: "The model can be inspected from every side. Rotate it to see how the rings overlap and how the stem connects to the base.",
        },
      });
    }
  }
  return doc;
}
