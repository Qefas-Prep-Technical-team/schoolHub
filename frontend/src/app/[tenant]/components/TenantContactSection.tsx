"use client";

import React from "react";
import Link from "next/link";
import { Clock, Globe, Mail, MapPin, Phone } from "lucide-react";
import { toast } from "react-toastify";
import { useSubmitInquiry } from "@/lib/api/hooks/useSchool";
import type { ResolvedLegalLink, ResolvedTenantConfig } from "./tenantTypes";

interface TenantContactSectionProps {
  tenant: string;
  config: ResolvedTenantConfig;
  darkMode: boolean;
}

function LegalAnchor({
  link,
  label,
  className,
}: {
  link: ResolvedLegalLink;
  label: string;
  className: string;
}) {
  if (link.isExternal) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
        {label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={className}>
      {label}
    </Link>
  );
}

export default function TenantContactSection({
  tenant,
  config,
  darkMode,
}: TenantContactSectionProps) {
  const { schoolName, primaryColor, contact, legalLinks } = config;
  const [inquiryForm, setInquiryForm] = React.useState({
    name: "",
    email: "",
    phone: "",
    subject: "Website Inquiry",
    message: "",
  });

  const { mutate: submitInquiry, isPending: isSubmittingInquiry } = useSubmitInquiry();

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingInquiry) return;

    const trimmedName = inquiryForm.name.trim();
    const trimmedEmail = inquiryForm.email.trim();
    const trimmedMessage = inquiryForm.message.trim();

    if (trimmedName.length < 2 || !trimmedEmail || trimmedMessage.length < 5) {
      toast.error("Please enter your full name, a valid email address, and your message.");
      return;
    }

    submitInquiry(
      {
        subdomain: tenant,
        data: {
          name: trimmedName,
          email: trimmedEmail,
          phone: inquiryForm.phone.trim(),
          subject: inquiryForm.subject.trim() || "Website Inquiry",
          message: trimmedMessage,
        },
      },
      {
        onSuccess: (response: { message?: string; emailSent?: boolean } | null) => {
          if (response?.emailSent === false) {
            toast.info(
              response.message ||
                `Your inquiry was saved to ${schoolName}'s admin portal. We'll respond soon.`,
            );
          } else {
            toast.success(
              response?.message ||
                `Inquiry sent to ${schoolName}! We will get back to you soon.`,
            );
          }
          setInquiryForm({
            name: "",
            email: "",
            phone: "",
            subject: "Website Inquiry",
            message: "",
          });
        },
        onError: (err: unknown) => {
          const serverMessage = (
            err as { response?: { data?: { message?: string } } }
          )?.response?.data?.message;
          toast.error(serverMessage || "Failed to submit inquiry. Please try again.");
        },
      },
    );
  };

  return (
    <section
      id="contact"
      className={`py-24 border-t transition-all duration-300 ${
        darkMode ? "bg-slate-900/30 border-slate-900" : "bg-slate-100/50 border-slate-200"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16">
        <div>
          <h2
            className="text-xs uppercase font-bold tracking-widest mb-3"
            style={{ color: primaryColor }}
          >
            Contact Us
          </h2>
          <h3
            className={`text-3xl sm:text-4xl font-bold mb-6 tracking-tight ${
              darkMode ? "text-white" : "text-slate-900"
            }`}
          >
            Get in Touch with {schoolName}
          </h3>
          <p
            className={`leading-relaxed text-base mb-10 max-w-md ${
              darkMode ? "text-slate-400" : "text-slate-600"
            }`}
          >
            Have questions about admissions, academic programs, or campus life? Send a message directly to the school team.
          </p>

          <div className="space-y-5">
            {contact.address && (
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}1A`,
                    color: primaryColor,
                    borderColor: `${primaryColor}33`,
                  }}
                >
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h5 className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>
                    Campus Address
                  </h5>
                  <p className={`text-sm mt-0.5 ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
                    {contact.address}
                  </p>
                </div>
              </div>
            )}

            {contact.phone && (
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}1A`,
                    color: primaryColor,
                    borderColor: `${primaryColor}33`,
                  }}
                >
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h5 className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>
                    Phone
                  </h5>
                  <a
                    href={`tel:${contact.phone}`}
                    className={`text-sm mt-0.5 block hover:underline ${
                      darkMode ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {contact.phone}
                  </a>
                </div>
              </div>
            )}

            {contact.email && (
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}1A`,
                    color: primaryColor,
                    borderColor: `${primaryColor}33`,
                  }}
                >
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h5 className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>
                    School Email
                  </h5>
                  <a
                    href={`mailto:${contact.email}`}
                    className={`text-sm mt-0.5 block hover:underline ${
                      darkMode ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {contact.email}
                  </a>
                </div>
              </div>
            )}

            {contact.operatingHours && (
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}1A`,
                    color: primaryColor,
                    borderColor: `${primaryColor}33`,
                  }}
                >
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h5 className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>
                    Operating Hours
                  </h5>
                  <p className={`text-sm mt-0.5 ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
                    {contact.operatingHours}
                  </p>
                </div>
              </div>
            )}

            {contact.website && /^https?:\/\//i.test(contact.website) && (
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}1A`,
                    color: primaryColor,
                    borderColor: `${primaryColor}33`,
                  }}
                >
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h5 className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>
                    Official Website
                  </h5>
                  <a
                    href={contact.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`text-sm mt-0.5 block hover:underline break-all ${
                      darkMode ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {contact.website}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          className={`border p-8 rounded-3xl shadow-2xl transition-all duration-300 ${
            darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
          }`}
        >
          <h4 className={`text-xl font-bold mb-6 ${darkMode ? "text-white" : "text-slate-900"}`}>
            Send an Inquiry
          </h4>
          <form className="space-y-5" onSubmit={handleInquirySubmit}>
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={inquiryForm.name}
                onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                placeholder="Parent or guardian name"
                className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all duration-300 ${
                  darkMode
                    ? "bg-slate-950 border-slate-800 text-white"
                    : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Email Address
              </label>
              <input
                type="email"
                required
                value={inquiryForm.email}
                onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                placeholder="you@example.com"
                className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all duration-300 ${
                  darkMode
                    ? "bg-slate-950 border-slate-800 text-white"
                    : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Phone Number <span className="font-normal normal-case opacity-70">(Optional)</span>
              </label>
              <input
                type="tel"
                value={inquiryForm.phone}
                onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })}
                placeholder="+234 800 000 0000"
                className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all duration-300 ${
                  darkMode
                    ? "bg-slate-950 border-slate-800 text-white"
                    : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Message
              </label>
              <textarea
                rows={4}
                required
                minLength={5}
                value={inquiryForm.message}
                onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
                placeholder="Tell us about your inquiry..."
                className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all duration-300 ${
                  darkMode
                    ? "bg-slate-950 border-slate-800 text-white"
                    : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={isSubmittingInquiry}
              className="w-full py-4 text-white font-semibold rounded-xl transition-all duration-300 shadow-lg hover:brightness-110 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmittingInquiry ? "Sending..." : "Submit Inquiry"}
            </button>
            <p
              className={`text-[11px] leading-relaxed text-center ${
                darkMode ? "text-slate-400" : "text-slate-500"
              }`}
            >
              By submitting this inquiry, you agree to the{" "}
              <LegalAnchor
                link={legalLinks.privacy}
                label="Privacy Policy"
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              />{" "}
              and{" "}
              <LegalAnchor
                link={legalLinks.terms}
                label="Terms of Service"
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              />
              . Your contact details are used solely by {schoolName} to respond to your inquiry.
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}

