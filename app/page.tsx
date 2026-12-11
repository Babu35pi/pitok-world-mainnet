import { PitokProvider } from "../components/pitok-provider";
import { PitokShell } from "../components/pitok-shell";

export default function Home() {
  return (
    <PitokProvider>
      <PitokShell />
    </PitokProvider>
  );
}
