import React, { createContext, useContext, useMemo } from 'react';
import type { Match } from '../types';
import type { NormalizeOptions } from './normalize';
import type { RefIndex } from './refs';
import type { Review, Reviews } from './review';

/** Per-collation context for components deep inside the result views. Two contexts, so that
 *  a verdict re-renders only what shows verdicts, not the (large) parallel reader. */
export interface RefsValue {
  refA: RefIndex | null;
  refB: RefIndex | null;
  /** The normalisation the result was collated with (null: none; the semantic method compares no forms). */
  norm?: NormalizeOptions | null;
}
export interface ReviewsValue {
  reviews: Reviews;
  setReview: (m: Match, patch: Partial<Omit<Review, 't'>>) => void;
}
export type Workspace = RefsValue & ReviewsValue;

const RefsContext = createContext<RefsValue>({ refA: null, refB: null, norm: null });
const ReviewsContext = createContext<ReviewsValue>({ reviews: {}, setReview: () => undefined });

export const WorkspaceProvider: React.FC<{ value: Workspace; children: React.ReactNode }> = ({ value, children }) => {
  const refs = useMemo(() => ({ refA: value.refA, refB: value.refB, norm: value.norm ?? null }), [value.refA, value.refB, value.norm]);
  const rv = useMemo(() => ({ reviews: value.reviews, setReview: value.setReview }), [value.reviews, value.setReview]);
  return (
    <RefsContext.Provider value={refs}>
      <ReviewsContext.Provider value={rv}>{children}</ReviewsContext.Provider>
    </RefsContext.Provider>
  );
};

export const useRefs = (): RefsValue => useContext(RefsContext);
export const useReviews = (): ReviewsValue => useContext(ReviewsContext);
/** Both (for components that show references and verdicts). */
export const useWorkspace = (): Workspace => ({ ...useContext(RefsContext), ...useContext(ReviewsContext) });
