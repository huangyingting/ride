import type { Metadata } from "next";
import { GamePlayer } from "@/components/GamePlayer";

export const metadata: Metadata = {
  title: "Down the Wall — Play in Browser",
  description:
    "Ride a mountain bike down the Great Wall of China at sunrise. Runs in your browser with three.js and Jolt Physics.",
};

export default function PlayPage() {
  return <GamePlayer />;
}
