import type { Metadata } from "next";
import GameScreen from "./GameScreen";
import "./guess.css";

export const metadata: Metadata = {
  title: "WeirdMal — What is normal?",
  description: "Can you guess what everyone else considers normal?",
  icons: {
    icon: "/weirdmal-logo.png",
    apple: "/weirdmal-logo.png",
  },
};

export default function GuessPage() {
  return (
    <main className="guess">
      <GameScreen />
    </main>
  );
}
