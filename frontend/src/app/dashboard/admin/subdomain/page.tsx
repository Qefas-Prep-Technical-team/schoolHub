"use client";

import React from "react";
import {
  useSchoolProfile,
  useSchoolSettings,
  useSchoolLandingPage,
  useUpdateSchoolLandingPage,
  useSchoolBilling
} from "@/lib/api/hooks/useSchool";
import SubdomainLivePreview from "./components/SubdomainLivePreview";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import { toast } from "react-toastify";
import ImageUpload from "@/components/reusable/ImageUpload";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import {
  Layout,
  Globe,
  Settings,
  Sparkles,
  Award,
  BookOpen,
  Users,
  Eye,
  Save,
  Plus,
  Trash2,
  Moon,
  Sun,
  Palette,
  ExternalLink,
  Copy,
  Check,
  CheckCircle,
  HelpCircle,
  FileText,
  RotateCcw,
  Crown,
  LayoutTemplate,
  Layers,
  Blocks,
  MapPin,
  Phone,
  Mail,
  X,
  LayoutDashboard
} from "lucide-react";
import { TooltipProvider, Tooltip as UITooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { useRouter } from "next/navigation";

const TEMPLATE_CONFIGS = [
  {
    id: "modern-academic",
    name: "Modern Academic",
    description: "A professional, multi-page layout ideal for modern schools and universities. Includes Home, About Us, and Admissions pages.",
    isPro: true,
    thumbnailType: "modern",
    customPages: [
      {
        id: "home",
        title: "Home",
        slug: "/",
        blocks: [
          {
            id: "b1",
            type: "HERO",
            content: { title: "Welcome to Excellence", subtitle: "Empowering the next generation with modern education.", bgImage: "", overlayOpacity: 55 }
          },
          {
            id: "b2",
            type: "TEXT",
            content: { heading: "Our Mission", text: "We strive to provide a world-class education that fosters critical thinking and innovation.", alignment: "center", padding: "py-16" }
          },
          {
            id: "b3",
            type: "GALLERY",
            content: { images: [] }
          }
        ]
      },
      {
        id: "about-us",
        title: "About Us",
        slug: "/about",
        blocks: [
          {
            id: "b4",
            type: "TEXT",
            content: { heading: "Our History", text: "Founded in 1990, our institution has a long legacy of academic excellence and community leadership.", alignment: "left", padding: "py-24" }
          }
        ]
      },
      {
        id: "admissions",
        title: "Admissions",
        slug: "/admissions",
        blocks: [
          {
            id: "b5",
            type: "TEXT",
            content: { heading: "Join Our Community", text: "We welcome passionate learners. Applications are open for the upcoming academic year. Contact our admissions office to schedule a campus tour.", alignment: "center", padding: "py-24", backgroundColor: "#f8fafc" }
          }
        ]
      }
    ]
  },
  {
    id: "creative-school",
    name: "Creative School",
    description: "A visually striking layout with an emphasis on imagery and portfolios. Perfect for art schools or design academies.",
    isPro: true,
    thumbnailType: "sidebar",
    customPages: [
      {
        id: "home",
        title: "Home",
        slug: "/",
        blocks: [
          {
            id: "c1",
            type: "HERO",
            content: { title: "Unleash Your Creativity", subtitle: "Where imagination meets education.", bgImage: "", overlayOpacity: 60 }
          },
          {
            id: "c2",
            type: "GALLERY",
            content: { images: [] }
          }
        ]
      },
      {
        id: "programs",
        title: "Programs",
        slug: "/programs",
        blocks: [
          {
            id: "c3",
            type: "TEXT",
            content: { heading: "Our Programs", text: "We offer diverse programs in visual arts, digital media, and performance.", alignment: "left", padding: "py-20" }
          }
        ]
      }
    ]
  }
];

export default function SubdomainBuilderPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const schoolId = user?.schools?.[0]?.schoolId || user?.tenantId || "";

  const { data: schoolProfile } = useSchoolProfile(schoolId);
  const { data: schoolSettings } = useSchoolSettings(schoolId);
  const { data: landingData, isLoading } = useSchoolLandingPage(schoolId);
  const { data: billingData } = useSchoolBilling(schoolId);
  const { mutate: updateLandingPage, isPending: isSaving } = useUpdateSchoolLandingPage();

  const currentPlanName = (billingData?.subscription?.plan || schoolProfile?.plan || user?.plan || "FREE").toUpperCase();
  const isFreeOrBasic = currentPlanName.includes("FREE") || currentPlanName.includes("BASIC") || currentPlanName.includes("STARTER") || currentPlanName === "";
  const isTopTierPlan = !isFreeOrBasic;

  const [activeTab, setActiveTab] = React.useState<"hero" | "about" | "highlights" | "testimonials" | "settings" | "templates" | "contact">("hero");
  const [previewDarkMode, setPreviewDarkMode] = React.useState(true);
  const [copiedLink, setCopiedLink] = React.useState(false);

  // Basic Text states
  const [heroTitle, setHeroTitle] = React.useState("");
  const [heroSubtitle, setHeroSubtitle] = React.useState("");
  const [heroImage, setHeroImage] = React.useState("");
  const [aboutTitle, setAboutTitle] = React.useState("");
  const [aboutText, setAboutText] = React.useState("");
  const [aboutImage, setAboutImage] = React.useState("");
  const [primaryColor, setPrimaryColor] = React.useState("#3b82f6");
  const [features, setFeatures] = React.useState<any[]>([]);
  const [testimonials, setTestimonials] = React.useState<any[]>([]);

  // Contact Info states
  const [contactEmail, setContactEmail] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [contactAddress, setContactAddress] = React.useState("");

  // Footer & Legal Links state
  const [footerText, setFooterText] = React.useState("");
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = React.useState("");
  const [termsOfServiceUrl, setTermsOfServiceUrl] = React.useState("");

  // Template Modal State
  const [selectedTemplate, setSelectedTemplate] = React.useState<any>(null);

  // Synchronize when landing data or school profile loads
  React.useEffect(() => {
    const profileName = schoolProfile?.name || "";
    const profileMotto = schoolProfile?.motto || "";
    const profileDesc = schoolProfile?.description || "";
    const profileBanner = schoolProfile?.bannerImage || "";
    const profileThemeColor = schoolSettings?.themeColor || "#2563eb";
    const profileSocialLinks =
      schoolProfile?.socialLinks && typeof schoolProfile.socialLinks === "object"
        ? (schoolProfile.socialLinks as Record<string, string>)
        : {};

    const isGenericHeroTitle = (v?: string | null) =>
      !v || v.trim().toLowerCase() === "welcome to our school";
    const isGenericHeroSubtitle = (v?: string | null) =>
      !v || v.trim().toLowerCase() === "empowering students to achieve their full potential.";
    const isGenericAboutTitle = (v?: string | null) =>
      !v || v.trim().toLowerCase() === "about us";
    const isGenericAboutText = (v?: string | null) =>
      !v ||
      v.trim().toLowerCase() ===
      "we provide a supportive and challenging learning environment that fosters academic excellence, critical thinking, and character development.";
    const isGenericColor = (v?: string | null) =>
      !v || ["#2563eb", "#3b82f6"].includes(v.trim().toLowerCase());

    if (landingData && landingData.id) {
      setHeroTitle(
        isGenericHeroTitle(landingData.heroTitle) ? profileName : landingData.heroTitle || "",
      );
      setHeroSubtitle(
        isGenericHeroSubtitle(landingData.heroSubtitle)
          ? profileMotto || profileDesc
          : landingData.heroSubtitle || "",
      );
      setHeroImage(landingData.heroImage || profileBanner || "");
      setAboutTitle(
        isGenericAboutTitle(landingData.aboutTitle)
          ? profileName
            ? `About ${profileName}`
            : "About Us"
          : landingData.aboutTitle || "",
      );
      setAboutText(
        isGenericAboutText(landingData.aboutText) ? profileDesc : landingData.aboutText || "",
      );
      setAboutImage(landingData.aboutImage || profileBanner || "");
      setPrimaryColor(
        isGenericColor(landingData.primaryColor)
          ? profileThemeColor
          : landingData.primaryColor || profileThemeColor,
      );
      setFeatures(Array.isArray(landingData.features) ? landingData.features : []);
      setTestimonials(Array.isArray(landingData.testimonials) ? landingData.testimonials : []);

      const contactData = landingData.contactInfo || {};
      setContactEmail(contactData.email || schoolProfile?.schoolEmail || "");
      setContactPhone(contactData.phone || schoolProfile?.phone || "");
      setContactAddress(contactData.address || schoolProfile?.address || "");
      setFooterText(landingData.footerText || contactData.footerText || "");
      setPrivacyPolicyUrl(
        landingData.privacyPolicyUrl ||
        contactData.privacyPolicyUrl ||
        profileSocialLinks.privacyPolicyUrl ||
        "",
      );
      setTermsOfServiceUrl(
        landingData.termsOfServiceUrl ||
        contactData.termsOfServiceUrl ||
        profileSocialLinks.termsOfServiceUrl ||
        "",
      );
    } else if (schoolProfile) {
      // Populate directly from the configured School Profile (zero boilerplate/fake data)
      setHeroTitle(profileName);
      setHeroSubtitle(profileMotto || profileDesc);
      setHeroImage(profileBanner);
      setAboutTitle(profileName ? `About ${profileName}` : "About Us");
      setAboutText(profileDesc);
      setAboutImage(profileBanner);
      setPrimaryColor(profileThemeColor);
      setFeatures([]);
      setTestimonials([]);

      setContactEmail(schoolProfile.schoolEmail || "");
      setContactPhone(schoolProfile.phone || "");
      setContactAddress(schoolProfile.address || "");
      setFooterText("");
      setPrivacyPolicyUrl(profileSocialLinks.privacyPolicyUrl || "");
      setTermsOfServiceUrl(profileSocialLinks.termsOfServiceUrl || "");
    }
  }, [landingData, schoolProfile, schoolSettings]);

  const subdomain = schoolProfile?.subdomain;
  const subdomainUrl = React.useMemo(() => {
    if (!subdomain) return "";
    const baseUrl = process.env.NEXT_PUBLIC_FRONTEND_URL;

    if (!baseUrl) {
      return `https://${subdomain}.qefashub.com`;
    }

    try {
      const url = new URL(baseUrl);
      if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
        // Windows and some browsers don't resolve *.localhost correctly, use lvh.me instead
        return `${url.protocol}//${subdomain}.lvh.me:${url.port || "3000"}`;
      } else {
        return `${url.protocol}//${subdomain}.${url.hostname}`;
      }
    } catch (e) {
      return `https://${subdomain}.qefashub.com`;
    }
  }, [subdomain]);

  const handleSave = () => {
    if (!schoolId) {
      toast.error("School ID not found. Please log in again.");
      return;
    }

    const payload = {
      heroTitle,
      heroSubtitle,
      heroImage,
      aboutTitle,
      aboutText,
      aboutImage,
      primaryColor,
      features,
      testimonials,
      contactInfo: {
        email: contactEmail,
        phone: contactPhone,
        address: contactAddress,
        footerText,
        privacyPolicyUrl,
        termsOfServiceUrl,
      },
      // Carry forward existing gallery if any
      gallery: landingData?.gallery || [],
      footerText,
      privacyPolicyUrl,
      termsOfServiceUrl,
    };

    updateLandingPage(
      { schoolId, data: payload },
      {
        onSuccess: () => {
          toast.success("School Landing Page updated successfully!");
        },
        onError: (err: any) => {
          console.error(err);
          toast.error("Failed to save. Please try again.");
        }
      }
    );
  };

  const handleApplyTemplate = () => {
    if (!selectedTemplate || !schoolId) return;

    // We update the landing page with the predefined customPages,
    // merging them with existing texts/colors so we don't wipe out basic data unless intended.
    const payload = {
      heroTitle, heroSubtitle, heroImage, aboutTitle, aboutText, aboutImage, primaryColor, features, testimonials,
      contactInfo: {
        email: contactEmail,
        phone: contactPhone,
        address: contactAddress,
        footerText,
        privacyPolicyUrl,
        termsOfServiceUrl,
      },
      footerText,
      privacyPolicyUrl,
      termsOfServiceUrl,
      gallery: landingData?.gallery || [],
      customPages: selectedTemplate.customPages,
      isDraft: false,
    };

    updateLandingPage(
      { schoolId, data: payload },
      {
        onSuccess: () => {
          toast.success("Template applied successfully!");
          router.push("/dashboard/admin/subdomain/pro-builder");
        },
        onError: (err: any) => {
          console.error(err);
          toast.error("Failed to apply template. Please try again.");
        }
      }
    );
  };

  const addFeature = () => {
    if (features.length >= 6) {
      toast.warn("You can add a maximum of 6 core highlights.");
      return;
    }
    setFeatures([
      ...features,
      {
        title: "New Highlight",
        description: "Describe this amazing feature or facility of your school.",
        icon: "Award"
      }
    ]);
  };

  const updateFeature = (index: number, key: string, value: string) => {
    const updated = [...features];
    updated[index][key] = value;
    setFeatures(updated);
  };

  const removeFeature = (index: number) => {
    setFeatures(features.filter((_, i) => i !== index));
  };

  const addTestimonial = () => {
    if (testimonials.length >= 4) {
      toast.warn("You can add a maximum of 4 testimonials.");
      return;
    }
    setTestimonials([
      ...testimonials,
      {
        name: "Parent Name",
        role: "Parent / Alumni / Student",
        text: "Add a quote reflecting their positive experience at your school."
      }
    ]);
  };

  const updateTestimonial = (index: number, key: string, value: string) => {
    const updated = [...testimonials];
    updated[index][key] = value;
    setTestimonials(updated);
  };

  const removeTestimonial = (index: number) => {
    setTestimonials(testimonials.filter((_, i) => i !== index));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans -mt-4 -mx-4 md:-mt-8 md:-mx-8">
        {/* Skeleton Sub-Header */}
        <div className="border-b border-slate-200 dark:border-slate-900 bg-white/80 dark:bg-slate-950/80 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-64" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-24 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>

        {/* Skeleton Main Split Screen */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-[calc(100vh-80px)]">
          {/* Skeleton Left Hand: Controls Panel */}
          <div className="w-full lg:w-[480px] border-r border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950 flex flex-col shrink-0">
            <div className="grid grid-cols-6 border-b border-slate-200 dark:border-slate-900 p-2 gap-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-8 w-full rounded-md" />
              ))}
            </div>
            <div className="p-6 space-y-6">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          </div>

          {/* Skeleton Right Hand: Preview Area */}
          <div className="flex-1 bg-slate-100/50 dark:bg-slate-900/20 p-4 lg:p-8 flex flex-col items-center overflow-y-auto">
            <Skeleton className="w-full max-w-[400px] md:max-w-[800px] h-[800px] rounded-b-2xl rounded-t-2xl border border-slate-200 dark:border-slate-900" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans -mt-4 -mx-4 md:-mt-8 md:-mx-8">
      {/* Visual Builder Sub-Header */}
      <div className="border-b border-slate-200 dark:border-slate-900 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md sticky -top-4 md:-top-8 z-40 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <Layout className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white uppercase">Visual Page Builder</h1>
                <TooltipProvider>
                  <UITooltip delayDuration={300}>
                    <TooltipTrigger asChild>
                      <button type="button" className="text-slate-400 hover:text-primary transition-colors focus:outline-none mt-0.5">
                        <Info size={16} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-200 border-none shadow-xl">
                      Customize your school's public-facing landing page. Update your hero banner, highlight core features, manage testimonials, and apply design templates to reflect your brand identity.
                    </TooltipContent>
                  </UITooltip>
                </TooltipProvider>
              </div>
              <span className="text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                Live
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider border flex items-center gap-1 ${isTopTierPlan
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                }`}>
                {isTopTierPlan && <Crown className="w-3 h-3" />}
                {currentPlanName.endsWith("PLAN") ? currentPlanName : `${currentPlanName} PLAN`}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize the look, branding, and copy of your public landing page.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto mt-2 sm:mt-0">
          {subdomain && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(subdomainUrl);
                  setCopiedLink(true);
                  toast.success("Public landing page URL copied!");
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-200"
                title="Copy live link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
              <a
                href={subdomainUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-200 flex items-center justify-center"
                title="Visit live page"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          <button
            onClick={() => {
              if (!isTopTierPlan || !currentPlanName) {
                toast.error("You must upgrade to the Institutional Growth plan to access the Pro Builder.");
                return;
              }
              router.push("/dashboard/admin/subdomain/pro-builder");
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white rounded-xl text-xs font-bold transition-all duration-200 shadow-lg shadow-amber-500/20 active:scale-95 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            Switch to Pro
          </button>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all duration-200 shadow-lg shadow-blue-500/10 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <Save className="w-4 h-4" />
            )}
            {isSaving ? "Saving..." : "Save & Publish"}
          </button>
        </div>
      </div>

      {/* Main Split Screen Interface */}
      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden min-h-[calc(100vh-80px)]">
        {/* Left Hand: Controls Panel (Elementor Style) */}
        <div className="w-full lg:w-[480px] lg:border-r border-b lg:border-b-0 border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950 flex flex-col lg:overflow-y-auto shrink-0 pb-8 lg:pb-16">
          {/* Tab Selection */}
          <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-900 bg-white/50 dark:bg-slate-950/50 sticky top-0 z-10 backdrop-blur-sm hide-scrollbar">
            {[
              { id: "templates", label: "Templates" },
              { id: "hero", label: "Hero" },
              { id: "about", label: "About" },
              { id: "highlights", label: "Highlights" },
              { id: "testimonials", label: "Quotes" },
              { id: "contact", label: "Contact" },
              { id: "settings", label: "Style" }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 whitespace-nowrap ${activeTab === t.id
                    ? "border-blue-500 text-blue-600 dark:text-blue-500 bg-blue-500/5"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Form Content */}
          <div className="p-6 space-y-6">
            {/* TEMPLATES & PRO UPSELL SECTION */}
            {activeTab === "templates" && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-900">

                  <div className="flex items-center gap-2">
                    <LayoutTemplate className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Website Templates</h3>
                  </div>
                  <TooltipProvider>
                    <UITooltip delayDuration={300}>
                      <TooltipTrigger asChild>
                        <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-auto">
                          <Info size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                        Browse and apply pre-designed layouts. Select a layout that best aligns with your school's brand to get started quickly.
                      </TooltipContent>
                    </UITooltip>
                  </TooltipProvider>
                </div>

                <div className="space-y-4">
                  {/* Free Default Template */}
                  <div className="relative p-1 rounded-2xl border-2 border-blue-500 bg-blue-500/5">
                    <div className="absolute -top-3 right-4 bg-blue-500 text-white text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full shadow-lg">
                      Current
                    </div>
                    <div className="w-full h-32 rounded-xl bg-slate-200 dark:bg-slate-900 overflow-hidden relative">
                      {/* Simple mock layout representation */}
                      <div className="absolute inset-x-0 top-0 h-10 bg-slate-300 dark:bg-slate-800"></div>
                      <div className="absolute inset-x-0 top-12 bottom-0 flex gap-2 p-2">
                        <div className="w-1/2 h-full bg-slate-300 dark:bg-slate-800 rounded"></div>
                        <div className="w-1/2 h-full bg-slate-300 dark:bg-slate-800 rounded"></div>
                      </div>
                    </div>
                    <div className="p-3 text-center">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">Classic Single Page</h4>
                      <p className="text-[10px] text-slate-500">Included in Free Tier</p>
                    </div>
                  </div>

                  {/* Pro Templates */}
                  <div className="grid grid-cols-2 gap-3">
                    {TEMPLATE_CONFIGS.map((template) => (
                      <div
                        key={template.id}
                        onClick={() => setSelectedTemplate(template)}
                        className="relative p-1 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:shadow-lg transition-all cursor-pointer group bg-white dark:bg-slate-900"
                      >
                        {template.isPro && (
                          <div className="absolute top-2 right-2 z-10 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full shadow-md flex items-center gap-1">
                            <Crown className="w-2.5 h-2.5" /> Pro
                          </div>
                        )}
                        <div className="w-full h-24 rounded-xl bg-slate-100 dark:bg-slate-950 overflow-hidden relative border border-slate-100 dark:border-slate-800">
                          {template.thumbnailType === "modern" ? (
                            <>
                              <div className="absolute inset-x-2 top-2 h-4 bg-blue-500/20 rounded-sm"></div>
                              <div className="absolute inset-x-2 top-8 bottom-2 bg-slate-200 dark:bg-slate-800 rounded-sm"></div>
                            </>
                          ) : (
                            <>
                              <div className="absolute left-2 w-8 top-2 bottom-2 bg-blue-500/20 rounded-sm"></div>
                              <div className="absolute left-12 right-2 top-2 bottom-2 bg-slate-200 dark:bg-slate-800 rounded-sm"></div>
                            </>
                          )}
                        </div>
                        <div className="p-2 text-center">
                          <h4 className="text-[10px] font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">{template.name}</h4>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 bg-gradient-to-br from-amber-500/10 to-orange-500/5 border border-amber-500/20 rounded-2xl p-5 relative overflow-hidden">
                  <div className="absolute -right-4 -top-4 w-16 h-16 bg-amber-500/10 rounded-full blur-xl"></div>
                  <h4 className="text-sm font-black text-amber-600 dark:text-amber-500 flex items-center gap-1.5 mb-3 uppercase tracking-tight">
                    <Crown className="w-4 h-4" /> Unlock Pro Features
                  </h4>
                  <ul className="space-y-3 mb-4">
                    <li className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 font-medium">
                      <Layers className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      Add multiple pages (Admissions, Gallery, Staff, etc.)
                    </li>
                    <li className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 font-medium">
                      <Blocks className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      Custom UI components (Carousels, Video Backgrounds, Buttons)
                    </li>
                    <li className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 font-medium">
                      <Palette className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      Advanced layout designs and complete font control
                    </li>
                  </ul>
                  {process.env.NEXT_PUBLIC_PRO_COMING_SOON === 'true' ? (
                    <button
                      disabled
                      className="w-full py-2 bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl text-[11px] font-bold cursor-not-allowed transition-all text-center inline-block"
                    >
                      Coming Soon
                    </button>
                  ) : (
                    <Link
                      href="/dashboard/admin/subdomain/pro-builder"
                      className="w-full py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white rounded-xl text-[11px] font-bold shadow-md shadow-amber-500/20 transition-all active:scale-95 text-center inline-block"
                    >
                      Upgrade to Pro Now
                    </Link>
                  )}
                </div>
              </div>
            )}

            {/* HERO SECTION CONTROLS */}
            {activeTab === "hero" && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-900">

                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Hero Banner Section</h3>
                  </div>
                  <TooltipProvider>
                    <UITooltip delayDuration={300}>
                      <TooltipTrigger asChild>
                        <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-auto">
                          <Info size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                        The very first section visitors see. Set a strong first impression with a captivating title, subtitle, and an engaging background image.
                      </TooltipContent>
                    </UITooltip>
                  </TooltipProvider>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Hero Section Title</label>
                  <input
                    type="text"
                    value={heroTitle}
                    onChange={(e) => setHeroTitle(e.target.value)}
                    placeholder={schoolProfile?.name || "Your School Name"}
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Hero Section Subtitle / Motto</label>
                  <textarea
                    rows={4}
                    value={heroSubtitle}
                    onChange={(e) => setHeroSubtitle(e.target.value)}
                    placeholder="Empowering young minds through academic excellence, innovation, and character building."
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200 resize-none"
                  ></textarea>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-900 rounded-2xl flex items-start gap-3">
                  <Globe className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-1">Synced with School Profile Banner</h4>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Upload a custom hero image below, or leave blank to automatically display your School Profile Campus Banner (or a clean branded gradient matching your school&apos;s theme color).
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <ImageUpload
                    label="Hero Background Image"
                    description="Upload an image to display in the header (16:9 recommended)"
                    value={heroImage}
                    onChange={(url) => setHeroImage(url)}
                    aspectRatio="video"
                  />
                </div>
              </div>
            )}

            {/* ABOUT SECTION CONTROLS */}
            {activeTab === "about" && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-900">

                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Vision & Mission Section</h3>
                  </div>
                  <TooltipProvider>
                    <UITooltip delayDuration={300}>
                      <TooltipTrigger asChild>
                        <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-auto">
                          <Info size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                        Introduce your school's history and core values. Share the founding principles that guide your educational approach.
                      </TooltipContent>
                    </UITooltip>
                  </TooltipProvider>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">About Title</label>
                  <input
                    type="text"
                    value={aboutTitle}
                    onChange={(e) => setAboutTitle(e.target.value)}
                    placeholder="Our Vision & Mission"
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">About Copy Description</label>
                  <textarea
                    rows={6}
                    value={aboutText}
                    onChange={(e) => setAboutText(e.target.value)}
                    placeholder="Describe your school's history, core educational values, and what makes the learning experience unique."
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200 resize-none"
                  ></textarea>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <ImageUpload
                    label="About Section Image"
                    description="Upload an image for the about section (4:3 recommended)"
                    value={aboutImage}
                    onChange={(url) => setAboutImage(url)}
                    aspectRatio="video"
                  />
                </div>
              </div>
            )}

            {/* CORE HIGHLIGHTS CONTROLS */}
            {activeTab === "highlights" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-900">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-blue-500 dark:text-blue-400" />

                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Core Highlights</h3>
                    <TooltipProvider>
                      <UITooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-2">
                            <Info size={14} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                          Showcase your school's top facilities, awards, or unique selling points using configurable cards.
                        </TooltipContent>
                      </UITooltip>
                    </TooltipProvider>
                  </div>

                  <button
                    onClick={addFeature}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all duration-200"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                {features.length === 0 ? (
                  <div className="text-center py-8 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl">
                    <p className="text-xs text-slate-500 font-medium">No highlights added yet. Click &ldquo;Add&rdquo; above to showcase your school&apos;s key strengths.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {features.map((feature, idx) => (
                      <div key={idx} className="p-4 border border-slate-200 dark:border-slate-900 bg-slate-50 dark:bg-slate-900/30 rounded-2xl space-y-3 relative group">
                        <button
                          onClick={() => removeFeature(idx)}
                          className="absolute top-4 right-4 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Highlight {idx + 1} Title</label>
                          <input
                            type="text"
                            value={feature.title}
                            onChange={(e) => updateFeature(idx, "title", e.target.value)}
                            placeholder="Expert Faculty"
                            className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Description</label>
                          <input
                            type="text"
                            value={feature.description}
                            onChange={(e) => updateFeature(idx, "description", e.target.value)}
                            placeholder="Describe what makes this notable."
                            className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Select Icon Category</label>
                          <select
                            value={feature.icon}
                            onChange={(e) => updateFeature(idx, "icon", e.target.value)}
                            className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200 cursor-pointer"
                          >
                            <option value="Award">Award / Ribbon</option>
                            <option value="BookOpen">Book / Curriculum</option>
                            <option value="Users">Users / Faculty</option>
                            <option value="Calendar">Calendar / Schedule</option>
                            <option value="MessageSquare">Message / Feedback</option>
                            <option value="ShieldCheck">Shield / Safety</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TESTIMONIALS / QUOTES CONTROLS */}
            {activeTab === "testimonials" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-900">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-500 dark:text-blue-400" />

                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Parent & Student Reviews</h3>
                    <TooltipProvider>
                      <UITooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-2">
                            <Info size={14} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                          Feature positive feedback from the community to build trust and demonstrate your impact.
                        </TooltipContent>
                      </UITooltip>
                    </TooltipProvider>
                  </div>

                  <button
                    onClick={addTestimonial}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all duration-200"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                {testimonials.length === 0 ? (
                  <div className="text-center py-8 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl">
                    <p className="text-xs text-slate-500 font-medium">No reviews added yet. The testimonials section stays hidden until you add real parent or student reviews.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {testimonials.map((t, idx) => (
                      <div key={idx} className="p-4 border border-slate-200 dark:border-slate-900 bg-slate-50 dark:bg-slate-900/30 rounded-2xl space-y-3 relative group">
                        <button
                          onClick={() => removeTestimonial(idx)}
                          className="absolute top-4 right-4 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-colors"
                          title="Remove testimonial"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Reviewer Name</label>
                          <input
                            type="text"
                            value={t.name}
                            onChange={(e) => updateTestimonial(idx, "name", e.target.value)}
                            placeholder="Sarah Jenkins"
                            className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Reviewer Role / Relationship</label>
                          <input
                            type="text"
                            value={t.role}
                            onChange={(e) => updateTestimonial(idx, "role", e.target.value)}
                            placeholder="Parent of Grade 5 Student"
                            className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Review Content</label>
                          <textarea
                            rows={3}
                            value={t.text}
                            onChange={(e) => updateTestimonial(idx, "text", e.target.value)}
                            placeholder="Enter their feedback quote."
                            className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200 resize-none"
                          ></textarea>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CONTACT SECTION CONTROLS */}
            {activeTab === "contact" && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-900">

                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Contact & Location</h3>
                  </div>
                  <TooltipProvider>
                    <UITooltip delayDuration={300}>
                      <TooltipTrigger asChild>
                        <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-auto">
                          <Info size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                        Provide accurate public contact information so prospective students and partners can easily reach you.
                      </TooltipContent>
                    </UITooltip>
                  </TooltipProvider>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email Address</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="admissions@school.edu"
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Phone Number</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+234 801 234 5678"
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Physical Address / Location</label>
                  <input
                    type="text"
                    value={contactAddress}
                    onChange={(e) => setContactAddress(e.target.value)}
                    placeholder="Greenwood Campus, Main Boulevard"
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                  />
                </div>
              </div>
            )}

            {/* BRANDING STYLE CONTROLS */}
            {activeTab === "settings" && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-900">

                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Branding Aesthetics</h3>
                  </div>
                  <TooltipProvider>
                    <UITooltip delayDuration={300}>
                      <TooltipTrigger asChild>
                        <button type="button" className="text-slate-400 hover:text-blue-500 focus:outline-none ml-auto">
                          <Info size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs p-3 text-sm leading-relaxed bg-slate-900 text-white dark:bg-slate-800 border-none shadow-xl">
                        Define global styling properties like your primary accent color to ensure a consistent visual identity.
                      </TooltipContent>
                    </UITooltip>
                  </TooltipProvider>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Primary Brand Accent Color</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-10 h-10 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 cursor-pointer overflow-hidden p-0"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="flex-1 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200 uppercase font-mono"
                    />
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-900/20 border border-slate-200 dark:border-slate-900 rounded-2xl space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-500 dark:text-emerald-400 animate-pulse" /> Custom Presets
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2">Click below to quickly set professional palettes:</p>
                  <div className="flex gap-2">
                    {[
                      { hex: "#3b82f6", name: "Classic Blue" },
                      { hex: "#10b981", name: "Emerald Green" },
                      { hex: "#6366f1", name: "Indigo Purple" },
                      { hex: "#f59e0b", name: "Gold Amber" },
                      { hex: "#ef4444", name: "Ruby Red" }
                    ].map((col) => (
                      <button
                        key={col.hex}
                        onClick={() => setPrimaryColor(col.hex)}
                        className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-800 transition-all active:scale-90 relative"
                        style={{ backgroundColor: col.hex }}
                        title={col.name}
                      >
                        {primaryColor === col.hex && (
                          <span className="absolute inset-0 flex items-center justify-center text-white drop-shadow font-bold text-xs">
                            ✓
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-6 border-t border-slate-200 dark:border-slate-900">
                  <div className="flex items-center gap-2 pb-2">
                    <LayoutDashboard className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-bold text-sm tracking-tight text-slate-900 dark:text-white uppercase">Global Footer & Legal Links</h3>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Footer Copyright Text</label>
                    <input
                      type="text"
                      value={footerText}
                      onChange={(e) => setFooterText(e.target.value)}
                      placeholder="© 2026 Your School Name. All rights reserved."
                      className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Privacy Policy URL <span className="font-normal normal-case text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="url"
                      value={privacyPolicyUrl}
                      onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
                      placeholder="https://yourschool.com/privacy (defaults to Qefas Hub Privacy Policy)"
                      className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Terms of Service URL <span className="font-normal normal-case text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="url"
                      value={termsOfServiceUrl}
                      onChange={(e) => setTermsOfServiceUrl(e.target.value)}
                      placeholder="https://yourschool.com/terms (defaults to Qefas Hub Terms of Service)"
                      className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all duration-200"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Leave blank to automatically link to Qefas Hub&apos;s standard Privacy Policy and Terms of Service in your school&apos;s public footer and inquiry form.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Hand: Interactive Visual Live Preview Frame (1-to-1 synced with public tenant site) */}
        <SubdomainLivePreview
          previewDarkMode={previewDarkMode}
          onToggleDarkMode={() => setPreviewDarkMode((prev) => !prev)}
          schoolProfile={schoolProfile}
          themeColor={schoolSettings?.themeColor}
          heroTitle={heroTitle}
          heroSubtitle={heroSubtitle}
          heroImage={heroImage}
          aboutTitle={aboutTitle}
          aboutText={aboutText}
          aboutImage={aboutImage}
          primaryColor={primaryColor}
          features={features}
          testimonials={testimonials}
          contactEmail={contactEmail}
          contactPhone={contactPhone}
          contactAddress={contactAddress}
          footerText={footerText}
          privacyPolicyUrl={privacyPolicyUrl}
          termsOfServiceUrl={termsOfServiceUrl}
        />
      </div>

      {/* Template Preview Modal */}
      {selectedTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <LayoutTemplate className="w-5 h-5 text-blue-500" />
                Template Preview
              </h3>
              <button
                onClick={() => setSelectedTemplate(null)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[70vh]">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-32 h-24 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                  <Layout className="w-8 h-8 text-slate-400" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">{selectedTemplate.name}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
                    {selectedTemplate.description}
                  </p>
                  <div className="flex gap-2">
                    {selectedTemplate.isPro && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-500 px-2 py-1 rounded">
                        <Crown className="w-3 h-3" /> Pro Template
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-blue-500 px-2 py-1 rounded">
                      <Layers className="w-3 h-3" /> {selectedTemplate.customPages.length} Pages
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Included Pages & Blocks</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedTemplate.customPages.map((page: any) => (
                    <div key={page.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                      <h5 className="font-bold text-sm text-slate-900 dark:text-white mb-2">{page.title}</h5>
                      <ul className="space-y-1.5">
                        {page.blocks.map((block: any, idx: number) => (
                          <li key={idx} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                            <Blocks className="w-3.5 h-3.5 text-slate-400" />
                            {block.type} Block
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end gap-3">
              <button
                onClick={() => setSelectedTemplate(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (selectedTemplate.isPro && ["FREE", "BASIC", "INSTITUTIONAL BASIC", "INSTITUTIONAL STARTER", ""].includes((schoolProfile?.plan || user?.plan || "FREE").toUpperCase().trim())) {
                    toast.error("This is a Pro Builder template. Please upgrade to a top-tier subscription to use it.");
                    return;
                  }
                  if (window.confirm("Applying this template will replace any Pro Builder pages you currently have. Do you want to continue?")) {
                    handleApplyTemplate();
                  }
                }}
                disabled={isSaving}
                className={`px-5 py-2 rounded-xl text-sm font-semibold shadow-md transition-colors flex items-center gap-2 ${selectedTemplate.isPro && ["FREE", "BASIC", "INSTITUTIONAL BASIC", "INSTITUTIONAL STARTER", ""].includes((schoolProfile?.plan || user?.plan || "FREE").toUpperCase().trim())
                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                    : "bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                  }`}
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : selectedTemplate.isPro && ["FREE", "BASIC", "INSTITUTIONAL BASIC", "INSTITUTIONAL STARTER", ""].includes((schoolProfile?.plan || user?.plan || "FREE").toUpperCase().trim()) ? (
                  <Crown className="w-4 h-4" />
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                {isSaving
                  ? "Applying..."
                  : selectedTemplate.isPro && ["FREE", "BASIC", "INSTITUTIONAL BASIC", "INSTITUTIONAL STARTER", ""].includes((schoolProfile?.plan || user?.plan || "FREE").toUpperCase().trim())
                    ? "Upgrade to Unlock"
                    : "Apply Template & Edit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
