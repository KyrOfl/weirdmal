import type { Metadata } from "next";
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "./defense.css";
import Game from "./GameScreen";

export const metadata: Metadata = {
  title: "Orc Invasion · WeirdMal Tower Defense",
  icons: {
    icon: { url: "/defense/ship.png", type: "image/png", sizes: "32x32" },
    apple: { url: "/defense/ship-apple.png", sizes: "180x180" },
  },
  alternates: { canonical: "https://weirdmal.com/" },
  description:
    "Defend three worlds against 40 waves of space invaders. Build towers, unlock upgrades and repel the orc invasion.",
};

export default function DefensePage() {
  return <Game />;
}
