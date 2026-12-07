import crypto from "crypto";

export type LoginType = "price-bulk" | "admin-workday";

export interface AuthTokenPayload {
  email: string;
  type: LoginType;
  iat: number;
}

const ALLOWED_TYPES: LoginType[] = ["price-bulk", "admin-workday"];

export function isValidLoginType(value: unknown): value is LoginType {
  return typeof value === "string" && ALLOWED_TYPES.includes(value as LoginType);
}

function getSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.PRICE_BULK_PASSWORD ||
    "delivering-default-secret"
  );
}

export function signAuthToken(email: string, type: LoginType): string {
  const payload: AuthTokenPayload = {
    email,
    type,
    iat: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(
  token: string,
  expectedType: LoginType
): AuthTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getSecret())
      .update(encoded)
      .digest("base64url");
    if (sig !== expectedSig) return null;

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AuthTokenPayload;
    if (payload.type !== expectedType) return null;
    return payload;
  } catch {
    return null;
  }
}
