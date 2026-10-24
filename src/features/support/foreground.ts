export function shouldRefreshSupportCase(previous: string, next: string): boolean {
  return previous !== "active" && next === "active";
}
