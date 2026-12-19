import { NextRequest, NextResponse } from "next/server";

/**
 * Validates the Bot API Key from the Authorization header.
 * Returns null if valid, or a NextResponse with 401 if invalid.
 */
export function requireBotAuth(request: NextRequest): NextResponse | null {
  const botApiKey = process.env.BOT_API_KEY;

  // Check if BOT_API_KEY is configured
  if (!botApiKey) {
    return NextResponse.json(
      { error: "Bot authentication not configured" },
      { status: 500 }
    );
  }

  // Extract Authorization header
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return NextResponse.json(
      { error: "Missing Authorization header" },
      { status: 401 }
    );
  }

  // Check Bearer token format
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return NextResponse.json(
      { error: "Invalid Authorization header format. Expected: Bearer <token>" },
      { status: 401 }
    );
  }

  const providedKey = parts[1];

  // Constant-time comparison to prevent timing attacks
  if (providedKey.length !== botApiKey.length) {
    return NextResponse.json(
      { error: "Invalid API key" },
      { status: 401 }
    );
  }

  let match = 0;
  for (let i = 0; i < botApiKey.length; i++) {
    match |= botApiKey.charCodeAt(i) ^ providedKey.charCodeAt(i);
  }

  if (match !== 0) {
    return NextResponse.json(
      { error: "Invalid API key" },
      { status: 401 }
    );
  }

  return null; // Valid auth
}