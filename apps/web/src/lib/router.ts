import { RoomCode } from "@mwp/core";
import { useSyncExternalStore } from "react";

export type Route =
  { name: "home" } | { name: "room"; code: string; autoJoin: boolean } | { name: "kit" };

const NAVIGATE = "mwp:navigate";

function subscribe(listener: () => void): () => void {
  window.addEventListener("popstate", listener);
  window.addEventListener(NAVIGATE, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(NAVIGATE, listener);
  };
}

function currentPath(): string {
  return location.pathname;
}

export function parseRoute(pathname: string, autoJoin = false): Route {
  if (pathname === "/dev/kit") return { name: "kit" };
  const match = /^\/r\/([^/]+)\/?$/.exec(pathname);
  const code = match?.[1]?.toUpperCase();
  if (code !== undefined && RoomCode.safeParse(code).success) {
    return { name: "room", code, autoJoin };
  }
  return { name: "home" };
}

export function navigate(path: string, options: { replace?: boolean; autoJoin?: boolean } = {}) {
  const state = { autoJoin: options.autoJoin ?? false };
  if (options.replace) history.replaceState(state, "", path);
  else history.pushState(state, "", path);
  window.dispatchEvent(new Event(NAVIGATE));
}

function autoJoinRequested(): boolean {
  const state: unknown = history.state;
  return (
    typeof state === "object" && state !== null && "autoJoin" in state && state.autoJoin === true
  );
}

export function consumeAutoJoin(): void {
  const state: unknown = history.state;
  const next =
    typeof state === "object" && state !== null
      ? { ...state, autoJoin: false }
      : { autoJoin: false };
  history.replaceState(next, "", location.href);
}

export function useRoute(): Route {
  const path = useSyncExternalStore(subscribe, currentPath);
  return parseRoute(path, autoJoinRequested());
}

export function roomUrl(code: string): string {
  return `${location.origin}/r/${code}`;
}
