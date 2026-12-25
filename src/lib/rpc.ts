// Browser helper for the SQL functions in supabase/migrations. (Not named *.client.ts: TanStack Start blocks that in SSR routes.)
import { supabase } from "@/integrations/supabase/client";

const FRIENDLY: Array<[RegExp, string]> = [
  [/no longer available/i, "That battle is no longer available."],
  [/not in progress/i, "This battle has ended."],
  [/out of order/i, "That answer was already recorded."],
  [/not authenticated/i, "Please sign in again."],
];

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const call = supabase.rpc.bind(supabase) as unknown as (f: string, a: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await call(fn, args);
  if (error) throw new Error(FRIENDLY.find(([re]) => re.test(error.message))?.[1] ?? "Something went wrong. Please try again.");
  return data as T;
}
