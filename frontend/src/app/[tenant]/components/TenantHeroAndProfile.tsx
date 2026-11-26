"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Layers,
  MapPin,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import type { ResolvedTenantConfig } from "./tenantTypes";

interface TenantHeroAndProfileProps {
  config: ResolvedTenantConfig;
  darkMode: boolean;
}

function renderFeatureIcon(iconName: string | undefined, primaryColor: string) {
  const iconClass = "w-6 h-6 transition-colors duration-300";
  switch (iconName) {
    case "BookOpen":
      return <BookOpen className={iconClass} style={{ color: primaryColor }} />;
    case "Users":
      return <Users className={iconClass} style={{ color: primaryColor }} />;
    case "Award":
      return <Award className={iconClass} style={{ color: primaryColor }} />;
    case "Calendar":
      return <Calendar className={iconClass} style={{ color: primaryColor }} />;
    case "MessageSquare":
      return <MessageSquare className={iconClass} style={{ color: primaryColor }} />;
    case "ShieldCheck":
      return <ShieldCheck className={iconClass} style={{ color: primaryColor }} />;
    default:
      return <GraduationCap className={iconClass} style={{ color: primaryColor }} />;
  }
}

export default function TenantHeroAndProfile({ config, darkMode }: TenantHeroAndProfileProps) {
  const {
    schoolName,
    schoolLogo,
    schoolMotto,
    primaryColor,
    heroTitle,
    heroSubtitle,
    heroImage,
    aboutTitle,
    aboutText,
    aboutImage,
    features,
    testimonials,
    gallery,
    profile,
    contact,
    socialLinks,
  } = config;

  const stats = profile?.stats;
  const hasRealStats = Boolean(
    stats && (stats.students > 0 || stats.teachers > 0 || stats.classes > 0),
  );
  const levels = profile?.levels || [];

  const profileFacts = [
    profile?.principal
      ? { label: "Principal / Head", value: profile.principal, icon: UserCheck }
      : null,
    profile?.schoolType
      ? { label: "Institution Type", value: profile.schoolType, icon: Building2 }
      : null,
    profile?.foundedYear
      ? { label: "Established", value: String(profile.foundedYear), icon: Calendar }
      : null,
    contact.operatingHours
      ? { label: "Operating Hours", value: contact.operatingHours, icon: Clock }
      : null,
    contact.address
      ? { label: "Campus Location", value: contact.address, icon: MapPin }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <>
      {/* Branded Institutional Hero Section */}
      <section
        id="home"
        className="relative min-h-[72vh] flex items-center justify-center py-20 px-6 overflow-hidden"
      >
        {/* Background: real school bannerImage or clean branded gradient (never old cartoon fallback) */}
        <div className="absolute inset-0 z-0">
          {heroImage ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroImage}
                alt={`${schoolName} campus banner`}
                className="w-full h-full object-cover"
              />
              <div
                className={`absolute inset-0 ${
                  darkMode
                    ? "bg-gradient-to-b from-slate-950/75 via-slate-950/65 to-slate-950/90"
                    : "bg-gradient-to-b from-slate-900/65 via-slate-900/55 to-slate-950/80"
                }`}
              />
            </>
          ) : (
            <div
              className="w-full h-full relative"
              style={{
                background: darkMode
                  ? `radial-gradient(circle at 20% 20%, ${primaryColor}40 0%, transparent 50%), radial-gradient(circle at 80% 30%, ${primaryColor}28 0%, transparent 45%), linear-gradient(160deg, #020617 0%, #0f172a 55%, #020617 100%)`
                  : `radial-gradient(circle at 20% 20%, ${primaryColor}26 0%, transparent 50%), radial-gradient(circle at 80% 30%, ${primaryColor}1c 0%, transparent 45%), linear-gradient(160deg, #0f172a 0%, #1e293b 55%, #0f172a 100%)`,
              }}
            >
              <div
                className="absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
                  backgroundSize: "48px 48px",
                }}
              />
            </div>
          )}
        </div>

        <div className="max-w-5xl mx-auto text-center relative z-10">
          {/* School Emblem */}
          <div className="flex justify-center mb-6">
            {schoolLogo ? (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-white/25 bg-white/10 backdrop-blur-md shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={schoolLogo} alt={schoolName} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl font-black text-white shadow-2xl border border-white/20"
                style={{ backgroundColor: primaryColor }}
              >
                {schoolName.substring(0, 2).toUpperCase()}
              </div>
            )}
          </div>

          {/* Institutional Metadata Pill */}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-6 bg-white/10 backdrop-blur-md border border-white/20 text-white">
            <GraduationCap className="w-3.5 h-3.5" style={{ color: primaryColor }} />
            <span>{profile?.schoolType ? `${profile.schoolType} Institution` : "Official School Portal"}</span>
            {profile?.foundedYear && (
              <>
                <span className="opacity-40">&bull;</span>
                <span>Est. {profile.foundedYear}</span>
              </>
            )}
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white mb-5 drop-shadow-sm">
            {heroTitle}
          </h1>

          <p className="text-base sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed font-medium text-slate-200">
            {heroSubtitle}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="w-full sm:w-auto px-8 py-4 text-white font-semibold rounded-xl transition-all duration-300 shadow-lg flex items-center justify-center gap-2 group hover:brightness-110 hover:-translate-y-0.5"
              style={{ backgroundColor: primaryColor }}
            >
              Access School Portal
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-200" />
            </Link>
            <a
              href="#contact"
              className="w-full sm:w-auto px-8 py-4 border font-semibold rounded-xl transition-all duration-200 flex items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-md border-white/25 text-white shadow-sm"
            >
              Send an Inquiry
            </a>
          </div>
        </div>
      </section>

      {/* School Profile & Overview Section (mirrors /dashboard/admin/school-profile) */}
      <section
        id="about"
        className={`py-20 border-t transition-colors duration-300 ${
          darkMode ? "border-slate-900" : "border-slate-200"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left 7 cols: Institutional Narrative, Academic Levels & Facts */}
          <div className="lg:col-span-7 space-y-8">
            <div>
              <p
                className="text-xs uppercase font-bold tracking-widest mb-2.5"
                style={{ color: primaryColor }}
              >
                School Profile
              </p>
              <h2
                className={`text-3xl sm:text-4xl font-bold tracking-tight mb-5 ${
                  darkMode ? "text-white" : "text-slate-900"
                }`}
              >
                {aboutTitle}
              </h2>
              <p
                className={`leading-relaxed text-base sm:text-lg whitespace-pre-line ${
                  darkMode ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {aboutText ||
                  `${schoolName} is committed to academic excellence, student growth, and transparent communication with parents and guardians.${schoolMotto ? ` Guided by our motto — "${schoolMotto}".` : ""}`}
              </p>
            </div>

            {/* Academic Levels configured in School Profile */}
            {levels.length > 0 && (
              <div
                className={`p-6 rounded-2xl border ${
                  darkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"
                }`}
              >
                <div className="flex items-center gap-2 mb-4">
                  <Layers className="w-4 h-4" style={{ color: primaryColor }} />
                  <h3
                    className={`text-xs font-bold uppercase tracking-wider ${
                      darkMode ? "text-slate-300" : "text-slate-700"
                    }`}
                  >
                    Academic Levels Offered
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {levels.map((level) => (
                    <span
                      key={level}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                        darkMode
                          ? "bg-slate-950 border-slate-800 text-slate-200"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      {level}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Key Profile Metadata Grid */}
            {profileFacts.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {profileFacts.map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div
                      key={fact.label}
                      className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                        darkMode
                          ? "bg-slate-900/50 border-slate-800"
                          : "bg-white border-slate-200 shadow-sm"
                      }`}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${primaryColor}1A`,
                          borderColor: `${primaryColor}33`,
                          color: primaryColor,
                        }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            darkMode ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {fact.label}
                        </p>
                        <p
                          className={`text-sm font-semibold mt-0.5 break-words ${
                            darkMode ? "text-white" : "text-slate-900"
                          }`}
                        >
                          {fact.value}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 5 cols: Visual Identity Card + Live Stats + Social/Website Links */}
          <div className="lg:col-span-5 space-y-6">
            <div
              className={`rounded-3xl overflow-hidden border shadow-xl ${
                darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
              }`}
            >
              {aboutImage ? (
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={aboutImage}
                    alt={`${schoolName} campus`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 flex items-center gap-3">
                    {schoolLogo && (
                      <div className="w-11 h-11 rounded-xl overflow-hidden border border-white/30 bg-white/10 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={schoolLogo} alt={schoolName} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-white font-bold text-base truncate">{schoolName}</p>
                      {schoolMotto && (
                        <p className="text-slate-200 text-xs truncate">{schoolMotto}</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="p-8 text-white relative overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${primaryColor} 0%, #0f172a 100%)`,
                  }}
                >
                  <div className="flex items-center gap-4">
                    {schoolLogo ? (
                      <div className="w-14 h-14 rounded-2xl overflow-hidden border border-white/25 bg-white/10 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={schoolLogo} alt={schoolName} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-black text-xl shrink-0">
                        {schoolName.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-widest text-white/75">
                        Institutional Identity
                      </p>
                      <h3 className="text-xl font-bold truncate mt-0.5">{schoolName}</h3>
                      {schoolMotto && (
                        <p className="text-xs text-white/80 mt-1 line-clamp-2">{schoolMotto}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="p-6 space-y-5">
                {hasRealStats && stats && (
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div
                      className={`p-3 rounded-2xl border ${
                        darkMode ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <p className={`text-xl font-black ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {stats.students.toLocaleString()}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 mt-0.5">Students</p>
                    </div>
                    <div
                      className={`p-3 rounded-2xl border ${
                        darkMode ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <p className={`text-xl font-black ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {stats.teachers.toLocaleString()}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 mt-0.5">Educators</p>
                    </div>
                    <div
                      className={`p-3 rounded-2xl border ${
                        darkMode ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <p className={`text-xl font-black ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {stats.classes.toLocaleString()}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 mt-0.5">Classes</p>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <p
                    className={`text-xs font-bold uppercase tracking-wider ${
                      darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    Quick Portal Access
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: "Admin Login", href: "/login/school-admin" },
                      { label: "Teacher Login", href: "/login/teacher" },
                      { label: "Student Login", href: "/login/student" },
                      { label: "Parent Login", href: "/login/parent" },
                    ].map((portal) => (
                      <Link
                        key={portal.href}
                        href={portal.href}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold text-center border transition-colors ${
                          darkMode
                            ? "bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-700 hover:bg-slate-800"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {portal.label}
                      </Link>
                    ))}
                  </div>
                </div>

                {(contact.website || socialLinks.length > 0) && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                    {contact.website && /^https?:\/\//i.test(contact.website) && (
                      <a
                        href={contact.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors"
                        style={{
                          color: primaryColor,
                          borderColor: `${primaryColor}40`,
                          backgroundColor: `${primaryColor}10`,
                        }}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Website
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {socialLinks.map((link) => (
                      <a
                        key={link.platform}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-colors ${
                          darkMode
                            ? "bg-slate-950 border-slate-800 text-slate-300 hover:text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {link.platform}
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Optional School-Configured Highlights */}
      {features.length > 0 && (
        <section
          id="features"
          className={`py-20 border-t transition-all duration-300 ${
            darkMode ? "bg-slate-900/30 border-slate-900" : "bg-slate-100/50 border-slate-200"
          }`}
        >
          <div className="max-w-7xl mx-auto px-6 text-center mb-14">
            <h2
              className="text-xs uppercase font-bold tracking-widest mb-3"
              style={{ color: primaryColor }}
            >
              Our Core Highlights
            </h2>
            <h3
              className={`text-3xl sm:text-4xl font-bold tracking-tight ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              Why Choose {schoolName}
            </h3>
          </div>

          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((feature, idx) => (
              <div
                key={`${feature.title}-${idx}`}
                className={`p-8 border rounded-3xl transition-all duration-300 shadow-lg hover:-translate-y-1 ${
                  darkMode
                    ? "bg-slate-900/60 hover:bg-slate-900 border-slate-800"
                    : "bg-white hover:bg-slate-50 border-slate-200"
                }`}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 border"
                  style={{
                    backgroundColor: `${primaryColor}1A`,
                    borderColor: `${primaryColor}33`,
                  }}
                >
                  {renderFeatureIcon(feature.icon, primaryColor)}
                </div>
                <h4
                  className={`text-xl font-bold mb-3 ${
                    darkMode ? "text-white" : "text-slate-900"
                  }`}
                >
                  {feature.title}
                </h4>
                <p
                  className={`leading-relaxed text-sm ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Optional School-Configured Gallery */}
      {gallery.length > 0 && (
        <section
          className={`py-20 border-t ${darkMode ? "border-slate-900" : "border-slate-200"}`}
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-12">
              <p
                className="text-xs uppercase font-bold tracking-widest mb-2"
                style={{ color: primaryColor }}
              >
                Campus Life
              </p>
              <h3
                className={`text-3xl font-bold tracking-tight ${
                  darkMode ? "text-white" : "text-slate-900"
                }`}
              >
                Gallery
              </h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
              {gallery.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  className={`aspect-[4/3] rounded-2xl overflow-hidden border shadow-md ${
                    darkMode ? "border-slate-800" : "border-slate-200"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img}
                    alt={`${schoolName} gallery ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Optional School-Configured Testimonials (never fake placeholders) */}
      {testimonials.length > 0 && (
        <section
          id="testimonials"
          className={`py-20 border-t transition-colors duration-300 ${
            darkMode ? "border-slate-900" : "border-slate-200"
          }`}
        >
          <div className="max-w-7xl mx-auto px-6 text-center mb-14">
            <h2
              className="text-xs uppercase font-bold tracking-widest mb-3"
              style={{ color: primaryColor }}
            >
              Testimonials
            </h2>
            <h3
              className={`text-3xl sm:text-4xl font-bold tracking-tight ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              What Parents &amp; Students Say
            </h3>
          </div>

          <div className="max-w-5xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            {testimonials.map((t, idx) => (
              <div
                key={`${t.name}-${idx}`}
                className={`p-8 border rounded-3xl flex flex-col justify-between shadow-sm ${
                  darkMode
                    ? "bg-slate-900/40 border-slate-800 text-slate-300"
                    : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                <p
                  className={`leading-relaxed italic mb-6 ${
                    darkMode ? "text-slate-300" : "text-slate-600"
                  }`}
                >
                  &ldquo;{t.text}&rdquo;
                </p>
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                      darkMode ? "bg-slate-800" : "bg-slate-100"
                    }`}
                    style={{ color: primaryColor }}
                  >
                    {t.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h5 className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>
                      {t.name}
                    </h5>
                    <p className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                      {t.role}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

