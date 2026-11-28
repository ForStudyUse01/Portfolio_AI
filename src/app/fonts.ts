import {
  Archivo,
  Bricolage_Grotesque,
  Fraunces,
  IBM_Plex_Sans,
  Instrument_Sans,
  JetBrains_Mono,
  Manrope,
  Newsreader,
  Space_Grotesk,
  Syne,
} from "next/font/google";

// Fonts are self-hosted at build time. Only the ones a page uses are downloaded.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", display: "swap" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", preload: false, axes: ["wdth"] });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", preload: false });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", preload: false });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", preload: false });
const syne = Syne({ subsets: ["latin"], variable: "--font-syne", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", preload: false });
const plex = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-plex", weight: ["300", "400", "500", "600", "700"], preload: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", preload: false });

export const fontVariables = [
  bricolage,
  instrument,
  archivo,
  fraunces,
  newsreader,
  space,
  syne,
  manrope,
  plex,
  jetbrains,
]
  .map((f) => f.variable)
  .join(" ");
