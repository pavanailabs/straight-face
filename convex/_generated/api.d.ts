/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as content_cast from "../content/cast.js";
import type * as content_clips from "../content/clips.js";
import type * as content_records from "../content/records.js";
import type * as content_rounds from "../content/rounds.js";
import type * as crons from "../crons.js";
import type * as game from "../game.js";
import type * as limits from "../limits.js";
import type * as measure from "../measure.js";
import type * as shrink from "../shrink.js";
import type * as stand from "../stand.js";
import type * as studio from "../studio.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "content/cast": typeof content_cast;
  "content/clips": typeof content_clips;
  "content/records": typeof content_records;
  "content/rounds": typeof content_rounds;
  crons: typeof crons;
  game: typeof game;
  limits: typeof limits;
  measure: typeof measure;
  shrink: typeof shrink;
  stand: typeof stand;
  studio: typeof studio;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
