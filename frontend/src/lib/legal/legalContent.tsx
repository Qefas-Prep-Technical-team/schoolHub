import React from 'react';
import Link from 'next/link';

export interface LegalSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

export interface LegalDocumentMeta {
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  version: string;
  summary: string;
  footerNote: string;
  supportLabel: string;
}

export const TERMS_META: LegalDocumentMeta = {
  badge: 'Legal Agreement',
  title: 'Terms of Service',
  subtitle: 'Please read these terms carefully before accessing or using Qefas Hub.',
  lastUpdated: 'June 4, 2026',
  version: 'Version 2.1',
  summary:
    'These Terms of Service govern your purchase and usage of the Qefas Hub school management platform and create a binding agreement. By accessing or using the systems, you accept these terms.',
  footerNote:
    'Qefas Hub. All rights reserved. Registered under global educational platform directives.',
  supportLabel: 'Contact Legal Support',
};

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'acceptance',
    title: '1. Acceptance of Terms',
    content: (
      <>
        <p>
          Welcome to Qefas Hub (&ldquo;the Platform&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;). By accessing, registering for, or using our school management systems, mobile applications, dashboard portals, or related services (collectively, the &ldquo;Service&rdquo;), you agree to be bound by these Terms of Service (&ldquo;Terms&rdquo;) and our Privacy Policy.
        </p>
        <p className="mt-3">
          If you are entering into these Terms on behalf of a school, educational institution, or other legal entity, you represent and warrant that you have the authority to bind such entity to these Terms. If you do not agree to these Terms, you must not access or use the Service.
        </p>
      </>
    ),
  },
  {
    id: 'accounts',
    title: '2. User Accounts and Registration',
    content: (
      <>
        <p>
          To access certain features of the Platform, you must register for an account. We offer portals tailored for four main categories of users: School Administrators, Teachers, Students, and Parents.
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Accuracy of Information:</strong> You agree to provide accurate, current, and complete information during the registration process and to keep your credentials updated.</li>
          <li><strong>Account Security:</strong> You are entirely responsible for maintaining the confidentiality of your account credentials (usernames and passwords) and for any and all activities that occur under your account. You must notify us immediately of any unauthorized use or security breach.</li>
          <li><strong>User Access Level:</strong> Users may only access the portal designated for their role. Unauthorized attempts to gain administrative privileges or access other user types&rsquo; interfaces will result in immediate account termination.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'billing',
    title: '3. Subscriptions, Fees, and Billing',
    content: (
      <>
        <p>
          Certain components of the Platform are available on a subscription basis. By signing up for a paid plan, you agree to pay the fees associated with your chosen tier (monthly, quarterly, or annually).
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Payment Terms:</strong> All payments are processed securely via third-party billing providers (e.g., Paystack). You authorize us to charge your payment method for recurring subscription fees until canceled.</li>
          <li><strong>Free Trials:</strong> If you register for a free trial, we will make the Service available to you free of charge until the end of the trial period. Upon expiration, access to premium features will be suspended unless a paid subscription is activated.</li>
          <li><strong>Cancellation and Refunds:</strong> You may cancel your subscription at any time via your billing dashboard. Subscription fees are non-refundable except as required by law or as expressly stated in a specific promotion. Upon cancellation, you will retain access until the end of your billing cycle.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'educational-data',
    title: '4. Educational Records and Compliance',
    content: (
      <>
        <p>
          Qefas Hub is designed to assist schools in managing student information, grades, attendance, and administrative records.
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Data Ownership:</strong> As between Qefas Hub and the school, the school retains ownership of all student and institutional data imported or generated through the Platform (&ldquo;School Data&rdquo;). Qefas Hub acts strictly as a data processor for School Data.</li>
          <li><strong>FERPA &amp; COPPA Compliance:</strong> The school is responsible for obtaining any necessary parental consent for student accounts, particularly for students under the age of 13, in compliance with the Children&rsquo;s Online Privacy Protection Act (COPPA), the Family Educational Rights and Privacy Act (FERPA), and applicable local privacy laws.</li>
          <li><strong>AI Scan &amp; Reconciliation:</strong> The Platform may provide premium automated features, such as OCR/AI exam grading scanners. The final verification and reconciliation of any automatically extracted grades remain the absolute responsibility of the school and its certified teachers.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'conduct',
    title: '5. Acceptable Use and Restrictions',
    content: (
      <>
        <p>
          You agree to use Qefas Hub solely for lawful educational and administrative purposes. You shall not:
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li>Copy, modify, distribute, or reverse engineer any part of the Platform or source code.</li>
          <li>Use automated scrapers, web spiders, or data mining software to extract contents, user listings, or institutional information from the Platform.</li>
          <li>Attempt to probe, scan, or test the vulnerability of our systems, networks, or API interfaces without explicit authorization.</li>
          <li>Upload or transmit files containing viruses, malware, trojan horses, or corrupted files designed to interrupt or damage Platform services.</li>
          <li>Submit fraudulent grade sheets, attendance logs, or false identity credentials.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'intellectual-property',
    title: '6. Intellectual Property Rights',
    content: (
      <>
        <p>
          All right, title, and interest in and to the Platform (excluding School Data), including the user interfaces, software code, platform architecture, design system, website copy, icons, illustrations, graphics, and trade marks are and will remain the exclusive property of Qefas Hub and its licensors.
        </p>
        <p className="mt-3">
          Nothing in these Terms grants you a license to use our trademarks, brand names, or logos without prior written consent.
        </p>
      </>
    ),
  },
  {
    id: 'disclaimers',
    title: '7. Warranty Disclaimers',
    content: (
      <>
        <p>
          THE SERVICE IS PROVIDED ON AN &ldquo;AS IS&rdquo; AND &ldquo;AS AVAILABLE&rdquo; BASIS. TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, QEFAS HUB DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
        </p>
        <p className="mt-3">
          WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, ACCURATE, FREE OF ERROR, OR THAT ANY DEFECTS WILL BE CORRECTED. DATA LOSS CAN OCCUR IN DIGITAL ECOSYSTEMS; CONSEQUENTLY, INSTITUTIONS ARE ADVISED TO KEEP INDEPENDENT BACKUPS OF CRITICAL RECORDS.
        </p>
      </>
    ),
  },
  {
    id: 'liability',
    title: '8. Limitation of Liability',
    content: (
      <>
        <p>
          TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL QEFAS HUB, ITS DIRECTORS, EMPLOYEES, OR AFFILIATES BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING WITHOUT LIMITATION LOSS OF PROFITS, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, ARISING OUT OF OR IN CONNECTION WITH YOUR USE OF OR INABILITY TO USE THE PLATFORM.
        </p>
        <p className="mt-3">
          IN NO EVENT SHALL OUR TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS EXCEED THE TOTAL FEES PAID BY YOU TO QEFAS HUB FOR THE SERVICE DURING THE TWELVE (12) MONTHS IMMEDIATELY PRECEDING THE CLAIM.
        </p>
      </>
    ),
  },
  {
    id: 'governing-law',
    title: '9. Governing Law and Jurisdiction',
    content: (
      <>
        <p>
          These Terms and any dispute arising out of your use of the Platform shall be governed by and construed in accordance with the laws of the country where our headquarters are located, without regard to its conflict of law principles.
        </p>
        <p className="mt-3">
          You agree to submit to the personal and exclusive jurisdiction of the competent courts located therein to resolve any legal disputes or actions.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: '10. Changes to Terms',
    content: (
      <>
        <p>
          We reserve the right to revise or update these Terms of Service at any time. If a revision is material, we will provide at least 30 days&rsquo; notice prior to any new terms taking effect by displaying a notice on our site or by sending an email.
        </p>
        <p className="mt-3">
          By continuing to access or use the Platform after those revisions become effective, you agree to be bound by the updated Terms.
        </p>
      </>
    ),
  },
];

export const PRIVACY_META: LegalDocumentMeta = {
  badge: 'Security & Trust',
  title: 'Privacy Policy',
  subtitle:
    'Your data trust is our highest priority. Learn how we manage, protect, and process educational information.',
  lastUpdated: 'June 4, 2026',
  version: 'Version 2.1',
  summary:
    'This policy outlines our strict commitments under standard privacy regulations including FERPA, COPPA, and regional educational guidelines. Qefas Hub only processes personal details to perform contracted educational operations.',
  footerNote:
    'Qefas Hub. All rights reserved. Data storage complies with international educational processing mandates.',
  supportLabel: 'Contact Privacy Team',
};

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'introduction',
    title: '1. Introduction and Roles',
    content: (
      <>
        <p>
          At Qefas Hub, we are committed to protecting the privacy of educational institutions, administrators, teachers, students, and parents. This Privacy Policy describes how we collect, use, store, and share personal information through our platform.
        </p>
        <p className="mt-3">
          <strong>Data Controller vs. Data Processor:</strong> For the purposes of student educational records and institutional data uploaded by schools, the school or educational institution is the Data Controller. Qefas Hub acts strictly as the Data Processor, handling student data solely under the direct instructions and authorization of the subscribing school.
        </p>
      </>
    ),
  },
  {
    id: 'information-collected',
    title: '2. Information We Collect',
    content: (
      <>
        <p>
          We collect information that you provide directly, as well as data automatically generated during your interactions with the Platform.
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Account Profile Data:</strong> Names, email addresses, phone numbers, role categories (Admin, Teacher, Student, Parent), and passwords.</li>
          <li><strong>Academic and Administrative Records:</strong> Gradebooks, assignments, attendance logs, exam schedules, class lists, and general school performance metrics uploaded by school staff.</li>
          <li><strong>Uploaded Media and Documents:</strong> Homework files, student avatars, and documents uploaded for analysis (such as exams uploaded for automated AI grade sheet scanning).</li>
          <li><strong>Payment Information:</strong> Billing details and subscription tokens. Payment processing is handled by third-party processors (such as Paystack). We do not store raw card numbers on our servers.</li>
          <li><strong>Technical and Usage Data:</strong> IP addresses, browser types, device information, access times, and cookies to manage active login sessions and verify security tokens.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'how-we-use-data',
    title: '3. How We Use Your Information',
    content: (
      <>
        <p>
          We process personal and institutional data for the following legitimate business and educational purposes:
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li>To operate, maintain, and provide the core functions of the Platform.</li>
          <li>To process exam files, recognize grading patterns via OCR/AI scanners, and generate performance analysis charts for schools.</li>
          <li>To manage subscriptions, issue invoices, and complete secure billing updates.</li>
          <li>To send critical system notifications, security updates, and transaction alerts.</li>
          <li>To verify user identity, prevent unauthorized portal access, and detect fraudulent activities.</li>
          <li>To provide technical and customer support.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'data-sharing',
    title: '4. How Information Is Shared',
    content: (
      <>
        <p>
          We do not sell, rent, or trade personal data to third parties for marketing or advertising. Data is only shared under the following conditions:
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Within the School Ecosystem:</strong> Student grades, attendance, and performance logs are visible to authorized administrators, teachers, and their designated parents.</li>
          <li><strong>With Trusted Service Providers:</strong> We share data with hosting services, email delivery services, database backup systems, and billing providers who are contractually bound to protect the data.</li>
          <li><strong>Legal Obligations:</strong> We may disclose information if required to do so by law, court order, or governmental authorities to comply with safety and legal obligations.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'student-privacy',
    title: '5. Student Privacy Compliance (COPPA & FERPA)',
    content: (
      <>
        <p>
          Because our Platform is utilized by schools to manage student information, we adhere strictly to student privacy standards:
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>FERPA Compliance:</strong> We act as a &ldquo;school official&rdquo; under the Family Educational Rights and Privacy Act (FERPA). School Data remains under the direct control of the school administration, and we process it only for authorized educational activities.</li>
          <li><strong>COPPA Compliance:</strong> We rely on the school to obtain parental consent before students under the age of 13 utilize the Platform. We do not gather personal data from minors for commercial marketing.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'data-security',
    title: '6. Data Security and Encryption',
    content: (
      <>
        <p>
          We employ industry-standard administrative, physical, and technical safeguards to keep personal and institutional data secure:
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Encryption:</strong> All network traffic between your device and the Platform is encrypted using Secure Socket Layer (SSL/TLS) protocols. Databases containing sensitive credentials, gradebooks, and records are encrypted at rest.</li>
          <li><strong>Access Control:</strong> Administrative access is restricted to verified personnel only. We utilize strict token verification middleware to confirm access rights for all portal routes.</li>
          <li><strong>Backup Mechanisms:</strong> Automatic incremental backups are conducted frequently and stored in secure, geographically redundant cloud instances to prevent data loss.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'retention-deletion',
    title: '7. Data Retention and Deletion',
    content: (
      <>
        <p>
          We store School Data for as long as the school maintains an active subscription with Qefas Hub.
        </p>
        <p className="mt-3">
          If a school cancels its account, we will retain the data for a standard grace period of 90 days to prevent accidental loss, after which the database records, uploaded papers, and account links will be permanently deleted or anonymized from our live servers, subject to backup rotation cycle latency.
        </p>
        <p className="mt-3">
          Individual users can request deactivation or permanent deletion of their account credentials and personal files at any time via our dedicated{' '}
          <Link href="/data-deletion" className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">
            User Data Deletion Request Page
          </Link>.
        </p>
      </>
    ),
  },
  {
    id: 'user-rights',
    title: '8. User Rights and Choices',
    content: (
      <>
        <p>
          Users are entitled to rights concerning their personal details:
        </p>
        <ul className="list-disc pl-6 mt-3 space-y-2">
          <li><strong>Access and Correction:</strong> Parents, teachers, and administrators can review and edit their account profile settings directly through the portal dashboards.</li>
          <li><strong>Data Portability:</strong> Schools can export their grades, rosters, and schedules in common formats (e.g., PDF, XLSX) directly from their portal settings.</li>
          <li><strong>Student Records Deletion:</strong> Requests to delete student accounts or modify academic records must be directed to the school administrator. As the processor, we cannot alter school records without official administrative request.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'changes',
    title: '9. Policy Modifications',
    content: (
      <>
        <p>
          We may update this Privacy Policy from time to time. When changes are made, we will adjust the &ldquo;Last Updated&rdquo; date at the top of this page.
        </p>
        <p className="mt-3">
          For material changes affecting student data processing, we will provide additional notice or require re-consent via school administrators.
        </p>
      </>
    ),
  },
];

