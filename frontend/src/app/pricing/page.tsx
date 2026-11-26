import FrequentlyAskedQuestions from "@/components/pricing/FrequentlyAskedQuestions";
import HeroSection from "@/components/pricing/HeroSection";
import PricingCard from "@/components/pricing/PricingCard";
import type { PricingData } from "@/components/Types/Pricing";
import type { FrequentlyAskedQuestions as PricingFaqItem } from "@/components/Types/Home";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

async function safeServerFetch<T>(path: string): Promise<T | undefined> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      signal: controller.signal,
      next: { revalidate: 60 },
    });
    if (!response.ok) return undefined;
    return (await response.json()) as T;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

export default async function PricingPage() {
  const [plansRes, settingsRes, faqRes] = await Promise.all([
    safeServerFetch<PricingData[]>("/payment/plans"),
    safeServerFetch<{ data?: Record<string, unknown> } | Record<string, unknown>>(
      "/platform/settings/public"
    ),
    safeServerFetch<PricingFaqItem[]>("/payment/faq"),
  ]);

  const initialPlans = Array.isArray(plansRes) && plansRes.length > 0 ? plansRes : undefined;
  const initialSettings =
    settingsRes && typeof settingsRes === "object"
      ? ("data" in settingsRes && settingsRes.data && typeof settingsRes.data === "object"
          ? (settingsRes.data as Record<string, unknown>)
          : (settingsRes as Record<string, unknown>))
      : undefined;
  const initialFaq = Array.isArray(faqRes) && faqRes.length > 0 ? faqRes : undefined;

  return (
    <main className="flex h-full items-center justify-center flex-col overflow-x-hidden">
      <HeroSection />
      <PricingCard
        initialPlans={initialPlans}
        initialSettings={initialSettings}
      />
      <FrequentlyAskedQuestions initialFaq={initialFaq} />
    </main>
  );
}
