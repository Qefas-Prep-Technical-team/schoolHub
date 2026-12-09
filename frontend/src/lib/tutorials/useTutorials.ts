"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createTutorial,
  deleteTutorial,
  fetchAllTutorials,
  fetchPublishedTutorial,
  fetchPublishedTutorials,
  moveTutorial,
  reorderTutorials,
  setTutorialPublished,
  updateTutorial,
  type TutorialInput,
  type TutorialItem,
  type UserRoleCategory,
} from "./tutorialData";

export const tutorialKeys = {
  all: ["tutorials"] as const,
  published: () => ["tutorials", "published"] as const,
  publishedOne: (idOrSlug: string) => ["tutorials", "published", idOrSlug] as const,
  manage: () => ["tutorials", "manage"] as const,
};

const FIVE_MINUTES = 1000 * 60 * 5;

/** Every published tutorial (small catalogue; filtered by role/section on the client). */
export function usePublishedTutorials() {
  return useQuery({
    queryKey: tutorialKeys.published(),
    queryFn: () => fetchPublishedTutorials(),
    staleTime: FIVE_MINUTES,
    retry: 1,
  });
}

export function usePublishedTutorial(idOrSlug: string) {
  return useQuery({
    queryKey: tutorialKeys.publishedOne(idOrSlug),
    queryFn: () => fetchPublishedTutorial(idOrSlug),
    staleTime: FIVE_MINUTES,
    retry: 1,
    enabled: Boolean(idOrSlug),
  });
}

/** Console: all tutorials including drafts. */
export function useManagedTutorials() {
  return useQuery({
    queryKey: tutorialKeys.manage(),
    queryFn: fetchAllTutorials,
    staleTime: 1000 * 60,
    retry: 1,
  });
}

function useInvalidateTutorials() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: tutorialKeys.all });
}

export function useSaveTutorial() {
  const invalidate = useInvalidateTutorials();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: TutorialInput }) =>
      id ? updateTutorial(id, input) : createTutorial(input),
    onSuccess: invalidate,
  });
}

export function useSetTutorialPublished() {
  const invalidate = useInvalidateTutorials();
  return useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) =>
      setTutorialPublished(id, isPublished),
    onSuccess: invalidate,
  });
}

export function useMoveTutorial() {
  const invalidate = useInvalidateTutorials();
  return useMutation({
    mutationFn: ({ id, role, sectionKey }: { id: string; role?: UserRoleCategory; sectionKey: string }) =>
      moveTutorial(id, { role, sectionKey }),
    onSuccess: invalidate,
  });
}

export function useDeleteTutorial() {
  const invalidate = useInvalidateTutorials();
  return useMutation({
    mutationFn: (id: string) => deleteTutorial(id),
    onSuccess: invalidate,
  });
}

/**
 * Reorders a section. The cached list is updated optimistically so the dragged card stays
 * where it was dropped, and rolled back if the server refuses.
 */
export function useReorderTutorials() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reorderTutorials,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: tutorialKeys.manage() });
      const previous = queryClient.getQueryData<TutorialItem[]>(tutorialKeys.manage());
      if (previous) {
        const position = new Map(input.orderedIds.map((id, index) => [id, index]));
        queryClient.setQueryData<TutorialItem[]>(
          tutorialKeys.manage(),
          previous.map((item) =>
            position.has(item.id) ? { ...item, order: position.get(item.id) as number } : item
          )
        );
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(tutorialKeys.manage(), context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: tutorialKeys.all }),
  });
}
