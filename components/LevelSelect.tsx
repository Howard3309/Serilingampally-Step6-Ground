import { ChevronDown, Layers3 } from "lucide-react";
import { floors } from "@/data/levels";
import { useViewer } from "@/lib/viewer";
import { AnimatePresence, motion } from "framer-motion";
import { time, transition } from "@/lib/motion";

// The underlying plan is shared. Cross-fade just the changing floor label
// without re-mounting the active photo or losing zoom, pan or keyboard focus.
export function FloorLabel({ level }: { level: number }) {
  return (
    <span style={{ display: "inline-grid" }}>
      <AnimatePresence initial={false}>
        <motion.span
          key={level}
          style={{ gridArea: "1/1" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition(time.quick)}
        >
          {floors[level - 1].label}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
export function LevelSelect({ level }: { level: number }) {
  return (
    <label className="level-select">
      <Layers3 size={17} />
      <FloorLabel level={level} />
      <ChevronDown size={15} />
      <select
        aria-label="Change level"
        value={level}
        onChange={(e) => useViewer.getState().dispatch({ type: "level", level: Number(e.target.value) })}
      >
        {floors.map((l) => (
          <option key={l.number} value={l.number}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
