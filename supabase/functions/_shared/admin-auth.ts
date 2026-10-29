import { HttpError } from "./http.ts";
import { requireAuthenticatedUser, type JwtVerifier } from "./auth.ts";

export type AdminChecker = (userId: string) => Promise<boolean>;

export async function requireAdmin(request: Request, verifyJwt: JwtVerifier, isAdmin: AdminChecker): Promise<string> {
  const { userId } = await requireAuthenticatedUser(request, verifyJwt);
  if (!(await isAdmin(userId))) throw new HttpError(403, "FORBIDDEN", "No autorizado.");
  return userId;
}
