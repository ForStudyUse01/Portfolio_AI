import {
  Anybody,
  Archivo,
  Barlow_Semi_Condensed,
  Bricolage_Grotesque,
  Fraunces,
  IBM_Plex_Sans,
  Instrument_Sans,
  Instrument_Serif,
  JetBrains_Mono,
  Manrope,
  Newsreader,
  Schibsted_Grotesk,
  Source_Serif_4,
  Space_Grotesk,
  Syne,
} from "next/font/google";

// Fonts are self-hosted at build time. Only the ones a page uses are downloaded.
// The app's own two faces; the rest are only for portfolio templates.
const anybody = Anybody({ subsets: ["latin"], variable: "--font-anybody", axes: ["wdth"], display: "swap" });
const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", preload: false });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", preload: false });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", preload: false });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", preload: false });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", preload: false });
const syne = Syne({ subsets: ["latin"], variable: "--font-syne", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", preload: false });
const plex = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-plex", weight: ["300", "400", "500", "600", "700"], preload: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", preload: false });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"], preload: false });
const instrumentSerif = Instrument_Serif({ subsets: ["latin"], variable: "--font-instrument-serif", weight: "400", style: ["normal", "italic"], preload: false });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source", style: ["normal", "italic"], preload: false });
const barlow = Barlow_Semi_Condensed({ subsets: ["latin"], variable: "--font-barlow", weight: ["400", "500", "600", "700"], preload: false });

export const fontVariables = [
  anybody,
  schibsted,
  bricolage,
  instrument,
  fraunces,
  newsreader,
  space,
  syne,
  manrope,
  plex,
  jetbrains,
  archivo,
  instrumentSerif,
  sourceSerif,
  barlow,
]
  .map((f) => f.variable)
  .join(" ");
