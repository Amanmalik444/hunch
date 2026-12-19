import { Kit } from "./Kit.tsx";
import { useRoute } from "./lib/router.ts";
import { useSound } from "./lib/sound.tsx";
import { Landing } from "./screens/Landing.tsx";
import { RoomScreen } from "./screens/RoomScreen.tsx";

export function App({ replayOpening }: { replayOpening: () => void }) {
  const route = useRoute();
  const sound = useSound();
  switch (route.name) {
    case "kit":
      return <Kit sound={sound} replayOpening={replayOpening} />;
    case "room":
      return <RoomScreen key={route.code} code={route.code} autoJoin={route.autoJoin} />;
    case "home":
      return <Landing />;
  }
}
