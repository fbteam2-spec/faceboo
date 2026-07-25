import { MockProvider } from "./mock";
import { MetaProvider } from "./meta";
import type { AdsDataProvider } from "./types";

let cached: AdsDataProvider | null = null;

/** เลือก provider ตาม env: ADS_DATA_SOURCE = mock | meta */
export function getProvider(): AdsDataProvider {
  if (cached) return cached;
  const source = (process.env.ADS_DATA_SOURCE ?? "mock").toLowerCase();
  cached = source === "meta" ? new MetaProvider() : new MockProvider();
  return cached;
}

export type { AdsDataProvider } from "./types";
