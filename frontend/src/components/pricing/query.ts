// fetch fetch pricing

import { useQuery } from "@tanstack/react-query";
import { PricingData } from "../Types/Pricing";
import { FrequentlyAskedQuestions } from "../Types/Home";
import { paymentService } from "@/lib/api/services/paymentService";

export const useFetchPricing = (initialData?: PricingData[]) => {
    const { data, isLoading, error } = useQuery<PricingData[]>({
        queryKey: ["fetchPricing"],
        queryFn: paymentService.getPlans,
        initialData: initialData && initialData.length > 0 ? initialData : undefined,
        staleTime: 1000 * 60 * 5,
        refetchOnWindowFocus: false,
    })
    return { data, isLoading, error };
}

// fetch fetch pricing faq
export const useFetchPricingFAQ = (initialData?: FrequentlyAskedQuestions[]) => {
    const { data, isLoading, error } = useQuery<FrequentlyAskedQuestions[]>({
        queryKey: ["fetchPricingFAQ"],
        queryFn: paymentService.getFAQ,
        initialData: initialData && initialData.length > 0 ? initialData : undefined,
        staleTime: 1000 * 60 * 10,
        refetchOnWindowFocus: false,
    })
    return { data, isLoading, error };
}
