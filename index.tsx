import { createFileRoute } from "@tanstack/react-router";
import { MansionGame } from "@/components/mansion-game";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return <MansionGame />;
}
