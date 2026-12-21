import { fromURL, toURL, overview, reduceRoute, routeLevel, type Route } from "./navigation";
import { useViewer } from "./viewer";

// One browser entry per level. A pop from a detail consumes a logical
// step and re-arms the same entry, so repeated Back works even on a deep link.
export function connectHistory() {
  const initial = fromURL(new URL(location.href));
  let depth = history.state?.towerDepth ?? 0;
  const write = (r: Route, push = false) => {
    if (push) depth++;
    const url = toURL(r, new URL(location.href));
    const method = push ? "pushState" : "replaceState";
    history[method]({ ...history.state, towerDepth: depth }, "", url);
  };
  if (initial.step !== "overview" && !depth) {
    write(overview);
    write(initial, true);
  } else write(initial);
  useViewer.getState().restore(initial);
  let popping = false;
  const stop = useViewer.subscribe(({ route }, last) => {
    if (popping || route === last.route) return;
    write(route, route.step !== "overview" && routeLevel(route) !== routeLevel(last.route));
  });
  const pop = (e: PopStateEvent) => {
    const incoming = e.state?.towerDepth ?? 0,
      current = useViewer.getState().route;
    const up = incoming < depth && current.step !== "overview";
    depth = incoming;
    const next = up ? reduceRoute(current, { type: "back" }) : fromURL(new URL(location.href));
    popping = true;
    useViewer.getState().restore(next);
    popping = false;
    if (up) write(next, next.step !== "overview");
  };
  window.addEventListener("popstate", pop);
  return () => {
    stop();
    window.removeEventListener("popstate", pop);
  };
}
