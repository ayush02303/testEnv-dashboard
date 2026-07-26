import { create } from 'zustand';
import { fixtureCases, fixtureRuns } from '@/mock';
import { environmentConfig, smeLegendConfig } from '@/config';
import type { DocumentCase, HitlDecision, HitlReview, PipelineRun } from '@/types/domain';
import type { EnvironmentId } from '@/types/config';

export interface HitlResolutionInput {
  reviewId: string;
  decision: HitlDecision;
  reviewer: string;
  feedback?: { category: string; comment: string }[];
  editCount?: number;
}

interface DashboardState {
  cases: DocumentCase[];
  runs: PipelineRun[];
  environment: EnvironmentId;
  activePersonaId: string;
  setEnvironment: (env: EnvironmentId) => void;
  setActivePersona: (personaId: string) => void;
  upsertCase: (documentCase: DocumentCase) => void;
  upsertRun: (run: PipelineRun) => void;
  resolveHitlReview: (input: HitlResolutionInput) => void;
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  cases: fixtureCases,
  runs: fixtureRuns,
  environment: environmentConfig.current,
  activePersonaId: smeLegendConfig.legends[0]?.id ?? '',

  setEnvironment: (env) => set({ environment: env }),
  setActivePersona: (personaId) => set({ activePersonaId: personaId }),

  upsertCase: (documentCase) =>
    set((state) => {
      const index = state.cases.findIndex((c) => c.id === documentCase.id);
      if (index === -1) return { cases: [documentCase, ...state.cases] };
      const next = state.cases.slice();
      next[index] = documentCase;
      return { cases: next };
    }),

  upsertRun: (run) =>
    set((state) => {
      const index = state.runs.findIndex((r) => r.id === run.id);
      if (index === -1) return { runs: [run, ...state.runs] };
      const next = state.runs.slice();
      next[index] = run;
      return { runs: next };
    }),

  resolveHitlReview: (input) => {
    const state = get();
    const documentCase = state.cases.find((c) => c.reviews.some((r) => r.id === input.reviewId));
    if (!documentCase) return;

    const updatedReviews: HitlReview[] = documentCase.reviews.map((review) => {
      if (review.id !== input.reviewId) return review;
      const now = new Date().toISOString();
      return {
        ...review,
        decision: input.decision,
        reviewer: input.reviewer,
        resolvedAt: now,
        editCount: input.editCount ?? review.editCount,
        feedback: input.feedback
          ? [
              ...review.feedback,
              ...input.feedback.map((f, idx) => ({
                id: `${review.id}-manual-feedback-${review.feedback.length + idx}`,
                reviewId: review.id,
                agentId: review.agentId,
                category: f.category,
                comment: f.comment,
                createdAt: now,
              })),
            ]
          : review.feedback,
      };
    });

    get().upsertCase({ ...documentCase, reviews: updatedReviews });
  },
}));
