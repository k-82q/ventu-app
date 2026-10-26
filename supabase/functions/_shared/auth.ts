import { HttpError } from "./http.ts";
export type JwtClaims = { sub?: unknown } | null;
export type JwtVerifier = (token: string) => Promise<JwtClaims>;
const unauthorized = () => new HttpError(401, "UNAUTHORIZED", "No autorizado.");
export async function requireAuthenticatedUser(request: Request, verifyJwt: JwtVerifier) {
  const match = request.headers.get("authorization")?.match(/^Bearer (\S+)$/);
  if (!match) throw unauthorized();
  const token = match[1];
  let claims;
  try {
    claims = await verifyJwt(token);
  } catch  {
    throw unauthorized();
  }
  if (typeof claims?.sub !== "string" || !claims.sub.trim()) {
    throw unauthorized();
  }
  return {
    userId: claims.sub,
    token
  };
}
