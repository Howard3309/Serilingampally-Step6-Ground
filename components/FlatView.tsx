import { ArrowLeft, Map } from "lucide-react";
import { atLevel } from "@/data/flats";
import { useViewer } from "@/lib/viewer";
import type { Route, Detail } from "@/lib/navigation";
import { PhotoViewer } from "./PhotoViewer";
import { asset } from "@/lib/asset";
export function FlatView({ route }: { route: Route & Detail }) {
  const { level, id } = route,
    { shots, areaSft } = atLevel(level, id);
  const { dispatch } = useViewer.getState();
  const photo = (index: number) => dispatch({ type: "shot", index });
  if (route.step === "shot")
    return (
      <section className="showcase shared">
        <PhotoViewer source="room" level={level} shots={shots} index={route.index} />
      </section>
    );
  return (
    <>
      <div className="room-pins">
        {shots.map((s, i) => (
          <button
            className="space-pin"
            id={"space-pin-" + i}
            key={s.id}
            aria-label={s.title}
            onClick={() => photo(i)}
          >
            {i + 1}
            <span>{s.title}</span>
          </button>
        ))}
      </div>
      <nav className="model-room-bar frosted" aria-label="Apartment views">
        <button className="exit-flat" onClick={() => dispatch({ type: "back" })}>
          <ArrowLeft size={17} />
          <span>Floor {level}</span>
        </button>
        <div>
          <strong>Flat {id}</strong>
          <small>{areaSft.toLocaleString("en-IN")} sft</small>
        </div>
        <div className="room-film">
          {shots.map((s, i) => (
            <button key={s.id} title={s.title} aria-label={"Open " + s.title} onClick={() => photo(i)}>
              <img alt="" src={asset(s.thumb)} />
            </button>
          ))}
        </div>
        <button className="open-flat-plan" onClick={() => dispatch({ type: "unfold" })}>
          <Map size={16} />
          Flat plan
        </button>
      </nav>
    </>
  );
}
