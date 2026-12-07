const TOKEN_KEY = "music_school_token";
const USER_KEY = "music_school_user";

export function clearLegacyAuth(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Cookie-based authentication works when local storage is unavailable.
  }
}

export function getLoginDestination(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next?.startsWith("/")) return "/";
  try {
    const destination = new URL(next, window.location.origin);
    return destination.origin === window.location.origin && destination.pathname !== "/login"
      ? destination.pathname + destination.search + destination.hash
      : "/";
  } catch {
    return "/";
  }
}

