import { NextRequest, NextResponse } from 'next/server';
import { foodCatalog } from '@/lib/food';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') ?? '';
  const limit = Number(req.nextUrl.searchParams.get('limit') ?? 15);

  if (q.trim().length < 2) {
    return NextResponse.json({ error: 'Query must be at least 2 characters' }, { status: 400 });
  }

  const data = await foodCatalog.searchProducts(q, limit);
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
    },
  });
}
