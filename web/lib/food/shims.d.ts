/**
 * Ambient shims so this package typechecks standalone (outside a Next.js app).
 * In a real Next.js project these modules are provided by `next` and
 * `server-only`, and these declarations are ignored.
 */
declare module 'server-only';

declare module 'next/server' {
  export class NextRequest extends Request {
    nextUrl: URL;
  }
  export class NextResponse {
    static json(
      body: unknown,
      init?: { status?: number; headers?: Record<string, string> }
    ): Response;
  }
}
