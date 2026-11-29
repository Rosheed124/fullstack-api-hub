// Bring in Next.js server response helper to send clean JSON answers.
import { NextRequest, NextResponse } from "next/server";
// Bring in our JWT creation and verification functions.
import { issueJwtToken, UserRole, verifyJwtToken } from "@/lib/auth";

// Handle POST requests to /api/auth/token to issue a brand-new signed JWT.
export async function POST(request: NextRequest) {
  try {
    // Read the JSON body sent from the frontend login panel.
    const body = (await request.json()) as { username?: string; role?: UserRole };
    // Use the provided username or fall back to a friendly default name.
    const username = body.username?.trim() || "rosheed-dev";
    // Pick a valid role, defaulting to "developer" if nothing was chosen.
    const role: UserRole =
      body.role === "guest" || body.role === "admin" || body.role === "developer"
        ? body.role
        : "developer";

    // Create the signed JWT token and read its decoded details.
    const issued = issueJwtToken(username, role);
    // Send the token back to the browser with a 200 OK status.
    return NextResponse.json(issued, { status: 200 });
  } catch {
    // If the request body was broken JSON, send back a clear 400 error.
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
}

// Handle GET requests to /api/auth/token to inspect and verify an existing Bearer token.
export async function GET(request: NextRequest) {
  // Read the Authorization header sent by the browser.
  const authHeader = request.headers.get("authorization") ?? "";
  // Strip off the "Bearer " prefix to get the raw token string.
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  // If no token was provided, tell the caller clearly with a 401 status.
  if (!token) {
    return NextResponse.json({ valid: false, error: "Missing Bearer token" }, { status: 401 });
  }

  // Verify the token signature and expiration.
  const verification = verifyJwtToken(token);
  // If the token failed verification, return 401 Unauthorized.
  if (!verification.valid) {
    return NextResponse.json(verification, { status: 401 });
  }

  // Otherwise return the verified token payload.
  return NextResponse.json(verification, { status: 200 });
}
