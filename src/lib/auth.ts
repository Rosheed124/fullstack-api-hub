// Bring in the jsonwebtoken library to create and check digital ID cards (JWTs).
import jwt from "jsonwebtoken";

// Pick the secret password used to sign tokens (uses environment variable or a safe local fallback).
const JWT_SECRET = process.env.JWT_SECRET ?? "nexus-gateway-dev-secret-2026";

// Define the three user roles our API gateway understands.
export type UserRole = "guest" | "developer" | "admin";

// Describe the information stored inside every digital ID card (JWT).
export interface TokenPayload {
  // Unique name or ID of the signed-in user.
  sub: string;
  // The user's permission level (guest, developer, or admin).
  role: UserRole;
  // Which rate-limit speed tier this user gets.
  tier: "standard" | "pro";
  // Time when the token was created (added automatically by jwt.sign).
  iat?: number;
  // Time when the token expires (added automatically by jwt.sign).
  exp?: number;
}

// Create a brand-new signed JWT digital ID card for a chosen role.
export function issueJwtToken(username: string, role: UserRole): {
  token: string;
  payload: TokenPayload;
  expiresIn: string;
} {
  // Give developers and admins the faster "pro" rate limit; guests get "standard".
  const tier: "standard" | "pro" = role === "guest" ? "standard" : "pro";
  // Build the data we want to lock inside the token.
  const payload: TokenPayload = {
    sub: username,
    role,
    tier,
  };
  // Set the token to stay valid for 2 hours.
  const expiresIn = "2h";
  // Sign and seal the token with our secret password so nobody can fake it.
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn });
  // Return the finished token string and its details.
  return { token, payload, expiresIn };
}

// Check if a given token string is genuine and not expired.
export function verifyJwtToken(token: string): {
  valid: boolean;
  payload: TokenPayload | null;
  error?: string;
} {
  // Try to verify the signature and expiration time.
  try {
    // Decode and verify the token using our secret password.
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    // Tell the caller the token is real and return the user info inside.
    return { valid: true, payload: decoded };
  } catch (err) {
    // Grab a simple, readable error message if the token was fake or expired.
    const message = err instanceof Error ? err.message : "Invalid token";
    // Tell the caller the check failed.
    return { valid: false, payload: null, error: message };
  }
}
