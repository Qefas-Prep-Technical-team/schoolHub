"use client";

import React, { useMemo } from "react";
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  Clock,
  Eye,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from "lucide-react";
import {
  resolveTenantConfig,
  type TenantFeatureItem,
  type TenantSchoolProfile,
  type TenantTestimonialItem,
} from "@/app/[tenant]/components/tenantTypes";

interface SubdomainLivePreviewProps {
  previewDarkMode: boolean;
  onToggleDarkMode: () => void;
  schoolProfile?: Partial<TenantSchoolProfile> | null;
  themeColor?: string | null;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  aboutTitle: string;
  aboutText: string;
  aboutImage: string;
  primaryColor: string;
  features: TenantFeatureItem[];
  testimonials: TenantTestimonialItem[];
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerText: string;
  privacyPolicyUrl: string;
  termsOfServiceUrl: string;
}

export default function SubdomainLivePreview({
  previewDarkMode,
  onToggleDarkMode,
  schoolProfile,
  themeColor,
  heroTitle,
  heroSubtitle,
  heroImage,
  aboutTitle,
  aboutText,
  aboutImage,
  primaryColor,
  features,
  testimonials,
  contactEmail,
  contactPhone,
  contactAddress,
  footerText,
  privacyPolicyUrl,
  termsOfServiceUrl,
}: SubdomainLivePreviewProps) {
  const config = useMemo(() => {
    const resolvedName = schoolProfile?.name || "Your School";
    return resolveTenantConfig({
      schoolName: resolvedName,
      schoolLogo: schoolProfile?.logo || null,
      schoolMotto: schoolProfile?.motto || null,
      schoolProfile: schoolProfile
        ? {
            id: schoolProfile.id || "preview",
            name: resolvedName,
            subdomain: schoolProfile.subdomain || null,
            logo: schoolProfile.logo || null,
            bannerImage: schoolProfile.bannerImage || null,
            motto: schoolProfile.motto || null,
            description: schoolProfile.description || null,
            address: schoolProfile.address || null,
            phone: schoolProfile.phone || null,
            schoolEmail: schoolProfile.schoolEmail || null,
            website: schoolProfile.website || null,
            foundedYear: schoolProfile.foundedYear || null,
            principal: schoolProfile.principal || null,
            schoolType: schoolProfile.schoolType || null,
            operatingHours: schoolProfile.operatingHours || null,
            socialLinks: schoolProfile.socialLinks || null,
            levels: schoolProfile.levels || [],
            themeColor: themeColor || null,
          }
        : null,
      landingPage: {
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
        footerText,
        privacyPolicyUrl,
        termsOfServiceUrl,
      },
      legalLinks: {
        privacyPolicyUrl: privacyPolicyUrl || null,
        termsOfServiceUrl: termsOfServiceUrl || null,
      },
    });
  }, [
    schoolProfile,
    themeColor,
    heroTitle,
    heroSubtitle,
    heroImage,
    aboutTitle,
    aboutText,
    aboutImage,
    primaryColor,
    features,
    testimonials,
    contactEmail,
    contactPhone,
    contactAddress,
    footerText,
    privacyPolicyUrl,
    termsOfServiceUrl,
  ]);

  const levels = config.profile?.levels || [];
  const profileFacts = [
    config.profile?.principal
      ? { label: "Principal", value: config.profile.principal, icon: UserCheck }
      : null,
    config.profile?.schoolType
      ? { label: "Type", value: config.profile.schoolType, icon: Building2 }
      : null,
    config.profile?.foundedYear
      ? { label: "Founded", value: String(config.profile.foundedYear), icon: Calendar }
      : null,
    config.contact.operatingHours
      ? { label: "Hours", value: config.contact.operatingHours, icon: Clock }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div className="flex-1 bg-slate-100/50 dark:bg-slate-900/20 p-2 sm:p-6 flex flex-col items-center lg:overflow-y-auto">
      {/* Frame Header */}
      <div className="w-full sm:w-[95%] max-w-none bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-900 rounded-t-2xl py-3 px-4 sm:px-6 flex items-center justify-between shrink-0 shadow-xl">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-blue-500" />
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
            LIVE PREVIEW SCREEN
          </span>
          <span className="hidden sm:inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            Synced with School Profile
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className={`p-1.5 border rounded-lg text-xs font-bold transition-all duration-200 ${
            previewDarkMode
              ? "bg-slate-900 border-slate-800 text-yellow-400 hover:text-yellow-300"
              : "bg-white border-slate-200 text-amber-500 hover:text-amber-600 shadow-sm"
          }`}
          title="Toggle preview theme"
        >
          {previewDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Live Preview Canvas */}
      <div
        className={`w-full sm:w-[95%] max-w-none border-x border-b border-slate-200 dark:border-slate-900 shadow-2xl transition-colors duration-300 min-h-[500px] flex flex-col relative rounded-b-2xl overflow-hidden ${
          previewDarkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
        }`}
      >
        {/* Header */}
        <div
          className={`h-14 border-b px-4 flex items-center justify-between shrink-0 transition-colors ${
            previewDarkMode ? "bg-slate-950/90 border-slate-900" : "bg-white/90 border-slate-200"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {config.schoolLogo ? (
              <div className="w-7 h-7 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={config.schoolLogo}
                  alt={config.schoolName}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-[10px] shrink-0"
                style={{ backgroundColor: config.primaryColor }}
              >
                {config.schoolName.substring(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <span className="block text-xs font-bold truncate">{config.schoolName}</span>
              {config.schoolMotto && (
                <span className="block text-[9px] opacity-60 truncate max-w-[160px]">
                  {config.schoolMotto}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-medium text-slate-400">
            <span>Overview</span>
            <span>About</span>
            {config.features.length > 0 && <span>Highlights</span>}
            <span>Contact</span>
            <span
              className="px-2.5 py-1 rounded-md text-white font-semibold"
              style={{ backgroundColor: config.primaryColor }}
            >
              Portal Login
            </span>
          </div>
        </div>

        {/* Hero */}
        <div className="relative py-14 px-6 text-center flex flex-col items-center justify-center min-h-[280px] overflow-hidden">
          <div className="absolute inset-0 z-0">
            {config.heroImage ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={config.heroImage}
                  alt={`${config.schoolName} banner`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/60 to-slate-950/85" />
              </>
            ) : (
              <div
                className="w-full h-full"
                style={{
                  background: `radial-gradient(circle at 20% 20%, ${config.primaryColor}40 0%, transparent 50%), linear-gradient(160deg, #020617 0%, #0f172a 60%, #020617 100%)`,
                }}
              />
            )}
          </div>

          <div className="relative z-10 space-y-3 max-w-xl text-white">
            <div className="flex justify-center">
              {config.schoolLogo ? (
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/25 bg-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={config.schoolLogo}
                    alt={config.schoolName}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-sm font-black text-white border border-white/20"
                  style={{ backgroundColor: config.primaryColor }}
                >
                  {config.schoolName.substring(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-bold bg-white/10 border border-white/20">
              <GraduationCap className="w-3 h-3" style={{ color: config.primaryColor }} />
              {config.profile?.schoolType
                ? `${config.profile.schoolType} Institution`
                : "Official School Portal"}
              {config.profile?.foundedYear ? ` • Est. ${config.profile.foundedYear}` : ""}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {config.heroTitle}
            </h1>

            <p className="text-xs leading-relaxed text-slate-200 max-w-md mx-auto">
              {config.heroSubtitle}
            </p>

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <span
                className="px-4 py-2 text-[10px] font-bold text-white rounded-lg shadow-sm"
                style={{ backgroundColor: config.primaryColor }}
              >
                Access School Portal
              </span>
              <span className="px-4 py-2 text-[10px] font-bold border border-white/25 bg-white/10 text-white rounded-lg">
                Send an Inquiry
              </span>
            </div>
          </div>
        </div>

        {/* School Profile & About */}
        <div
          className={`py-10 px-6 border-t transition-colors ${
            previewDarkMode ? "border-slate-900" : "border-slate-200"
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start max-w-3xl mx-auto">
            <div className="md:col-span-7 space-y-4 text-left">
              <div>
                <span
                  className="text-[9px] uppercase font-bold tracking-widest"
                  style={{ color: config.primaryColor }}
                >
                  School Profile
                </span>
                <h2 className="text-lg font-bold tracking-tight mt-0.5">{config.aboutTitle}</h2>
              </div>
              <p className="text-xs leading-relaxed opacity-80 whitespace-pre-line">
                {config.aboutText ||
                  `${config.schoolName} is committed to academic excellence, student growth, and transparent communication with parents and guardians.`}
              </p>

              {levels.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[9px] font-bold uppercase tracking-wider opacity-60 flex items-center gap-1">
                    <Layers className="w-3 h-3" style={{ color: config.primaryColor }} />
                    Academic Levels
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {levels.slice(0, 8).map((lvl) => (
                      <span
                        key={lvl}
                        className={`px-2 py-0.5 rounded-md text-[9px] font-semibold border ${
                          previewDarkMode
                            ? "bg-slate-900 border-slate-800 text-slate-300"
                            : "bg-white border-slate-200 text-slate-700"
                        }`}
                      >
                        {lvl}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {profileFacts.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5">
                  {profileFacts.map((fact) => {
                    const Icon = fact.icon;
                    return (
                      <div
                        key={fact.label}
                        className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                          previewDarkMode
                            ? "bg-slate-900/60 border-slate-800"
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <Icon
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: config.primaryColor }}
                        />
                        <div className="min-w-0">
                          <p className="text-[8px] font-bold uppercase opacity-60">{fact.label}</p>
                          <p className="text-[10px] font-semibold truncate">{fact.value}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className={`md:col-span-5 rounded-2xl overflow-hidden border ${
                previewDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
              }`}
            >
              {config.aboutImage ? (
                <div className="aspect-[16/10] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={config.aboutImage}
                    alt={`${config.schoolName} campus`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className="p-5 text-white"
                  style={{
                    background: `linear-gradient(135deg, ${config.primaryColor} 0%, #0f172a 100%)`,
                  }}
                >
                  <p className="text-[9px] uppercase tracking-widest text-white/75 font-bold">
                    Portal Identity
                  </p>
                  <p className="text-sm font-bold mt-1 truncate">{config.schoolName}</p>
                </div>
              )}
              <div className="p-3.5 grid grid-cols-2 gap-2 text-[9px] font-semibold text-center">
                {["Admin Login", "Teacher Login", "Student Login", "Parent Login"].map((lbl) => (
                  <div
                    key={lbl}
                    className={`py-1.5 px-2 rounded-lg border ${
                      previewDarkMode
                        ? "bg-slate-950 border-slate-800 text-slate-300"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    {lbl}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Highlights (only rendered when configured) */}
        {config.features.length > 0 && (
          <div
            className={`py-10 px-6 border-t transition-colors ${
              previewDarkMode
                ? "bg-slate-900/20 border-slate-900"
                : "bg-slate-100/50 border-slate-200"
            }`}
          >
            <h3 className="text-center text-xs font-bold uppercase tracking-widest opacity-60 mb-5">
              Why Choose {config.schoolName}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
              {config.features.map((f, i) => (
                <div
                  key={`${f.title}-${i}`}
                  className={`p-4 border rounded-2xl text-left ${
                    previewDarkMode
                      ? "bg-slate-950 border-slate-900"
                      : "bg-white border-slate-200 shadow-sm"
                  }`}
                >
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center mb-3 border"
                    style={{
                      backgroundColor: `${config.primaryColor}14`,
                      borderColor: `${config.primaryColor}33`,
                      color: config.primaryColor,
                    }}
                  >
                    {f.icon === "BookOpen" ? (
                      <BookOpen className="w-3.5 h-3.5" />
                    ) : f.icon === "Users" ? (
                      <Users className="w-3.5 h-3.5" />
                    ) : f.icon === "ShieldCheck" ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Award className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <h4 className="text-xs font-bold mb-1">{f.title}</h4>
                  <p className="text-[10px] leading-relaxed opacity-70">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Testimonials (only rendered when configured) */}
        {config.testimonials.length > 0 && (
          <div
            className={`py-10 px-6 border-t transition-colors ${
              previewDarkMode ? "bg-slate-950 border-slate-900" : "bg-white border-slate-200"
            }`}
          >
            <h3 className="text-center text-xs font-bold uppercase tracking-widest opacity-60 mb-5">
              What Parents &amp; Students Say
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
              {config.testimonials.map((t, i) => (
                <div
                  key={`${t.name}-${i}`}
                  className={`p-4 rounded-xl border ${
                    previewDarkMode
                      ? "bg-slate-900/50 border-slate-800"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <p className="text-[10px] italic opacity-80 mb-2.5">&ldquo;{t.text}&rdquo;</p>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold bg-slate-200 dark:bg-slate-800"
                      style={{ color: config.primaryColor }}
                    >
                      {t.name.substring(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-[10px] font-bold">{t.name}</p>
                      <p className="text-[8px] opacity-60 uppercase">{t.role}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Contact & Inquiry */}
        <div
          className={`py-10 px-6 border-t transition-colors ${
            previewDarkMode
              ? "bg-slate-900/20 border-slate-900"
              : "bg-slate-100/50 border-slate-200"
          }`}
        >
          <div className="max-w-3xl mx-auto flex flex-col md:flex-row gap-6">
            <div className="flex-1 space-y-3">
              <div>
                <h3
                  className="text-[10px] font-bold uppercase tracking-widest mb-1"
                  style={{ color: config.primaryColor }}
                >
                  Contact Us
                </h3>
                <h2 className="text-base font-bold tracking-tight">
                  Get in Touch with {config.schoolName}
                </h2>
              </div>

              <div className="space-y-3">
                {config.contact.address && (
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-6 h-6 rounded flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: `${config.primaryColor}1A`,
                        color: config.primaryColor,
                        borderColor: `${config.primaryColor}33`,
                      }}
                    >
                      <MapPin className="w-3 h-3" />
                    </div>
                    <div>
                      <p className="text-[9px] font-bold">Campus Address</p>
                      <p className="text-[9px] opacity-75">{config.contact.address}</p>
                    </div>
                  </div>
                )}

                {config.contact.phone && (
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-6 h-6 rounded flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: `${config.primaryColor}1A`,
                        color: config.primaryColor,
                        borderColor: `${config.primaryColor}33`,
                      }}
                    >
                      <Phone className="w-3 h-3" />
                    </div>
                    <div>
                      <p className="text-[9px] font-bold">Phone</p>
                      <p className="text-[9px] opacity-75">{config.contact.phone}</p>
                    </div>
                  </div>
                )}

                {config.contact.email && (
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-6 h-6 rounded flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: `${config.primaryColor}1A`,
                        color: config.primaryColor,
                        borderColor: `${config.primaryColor}33`,
                      }}
                    >
                      <Mail className="w-3 h-3" />
                    </div>
                    <div>
                      <p className="text-[9px] font-bold">School Email (Inquiry Recipient)</p>
                      <p className="text-[9px] opacity-75">{config.contact.email}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div
              className={`flex-1 p-4 rounded-xl border ${
                previewDarkMode
                  ? "bg-slate-950 border-slate-800"
                  : "bg-white border-slate-200 shadow-sm"
              }`}
            >
              <h4 className="text-[10px] font-bold mb-2.5">Send an Inquiry</h4>
              <div className="space-y-2">
                <div className="h-6 w-full rounded bg-slate-200 dark:bg-slate-800 opacity-50" />
                <div className="h-6 w-full rounded bg-slate-200 dark:bg-slate-800 opacity-50" />
                <div className="h-12 w-full rounded bg-slate-200 dark:bg-slate-800 opacity-50" />
                <div
                  className="h-7 w-full rounded flex items-center justify-center text-[9px] font-bold text-white shadow-sm"
                  style={{ backgroundColor: config.primaryColor }}
                >
                  Submit Inquiry
                </div>
                <p className="text-[8px] opacity-65 text-center leading-relaxed pt-0.5">
                  By submitting, you agree to the <span className="underline">Privacy Policy</span>{" "}
                  and <span className="underline">Terms of Service</span>.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer with Legal Links Preview */}
        <div
          className={`py-5 px-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] ${
            previewDarkMode
              ? "bg-slate-950 border-slate-900 text-slate-400"
              : "bg-white border-slate-200 text-slate-600"
          }`}
        >
          <p className="truncate max-w-md">{config.footerText}</p>
          <div className="flex items-center gap-4 font-semibold shrink-0">
            <span title={config.legalLinks.privacy.href}>Privacy Policy</span>
            <span title={config.legalLinks.terms.href}>Terms of Service</span>
            <span>Data Deletion</span>
          </div>
        </div>
      </div>
    </div>
  );
}

