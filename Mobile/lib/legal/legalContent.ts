/**
 * AUTO-GENERATED from frontend/src/lib/legal/legalContent.tsx — do not edit by hand.
 * The web page is the source of truth; regenerate this file when it changes so
 * the mobile Terms of Service and Privacy Policy stay word-for-word identical.
 */

export interface LegalSpan {
  text: string;
  bold?: boolean;
  /** Web path (e.g. "/data-deletion"), opened on the website */
  href?: string;
}

export type LegalBlock = { type: 'p'; spans: LegalSpan[] } | { type: 'ul'; items: LegalSpan[][] };

export interface LegalSection {
  id: string;
  title: string;
  blocks: LegalBlock[];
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
  "badge": "Legal Agreement",
  "title": "Terms of Service",
  "subtitle": "Please read these terms carefully before accessing or using Qefas Hub.",
  "lastUpdated": "June 4, 2026",
  "version": "Version 2.1",
  "summary": "These Terms of Service govern your purchase and usage of the Qefas Hub school management platform and create a binding agreement. By accessing or using the systems, you accept these terms.",
  "footerNote": "Qefas Hub. All rights reserved. Registered under global educational platform directives.",
  "supportLabel": "Contact Legal Support"
};

export const TERMS_SECTIONS: LegalSection[] = [
  {
    "id": "acceptance",
    "title": "1. Acceptance of Terms",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "Welcome to Qefas Hub (“the Platform”, “we”, “us”, or “our”). By accessing, registering for, or using our school management systems, mobile applications, dashboard portals, or related services (collectively, the “Service”), you agree to be bound by these Terms of Service (“Terms”) and our Privacy Policy."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "If you are entering into these Terms on behalf of a school, educational institution, or other legal entity, you represent and warrant that you have the authority to bind such entity to these Terms. If you do not agree to these Terms, you must not access or use the Service."
          }
        ]
      }
    ]
  },
  {
    "id": "accounts",
    "title": "2. User Accounts and Registration",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "To access certain features of the Platform, you must register for an account. We offer portals tailored for four main categories of users: School Administrators, Teachers, Students, and Parents."
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Accuracy of Information:",
              "bold": true
            },
            {
              "text": " You agree to provide accurate, current, and complete information during the registration process and to keep your credentials updated."
            }
          ],
          [
            {
              "text": "Account Security:",
              "bold": true
            },
            {
              "text": " You are entirely responsible for maintaining the confidentiality of your account credentials (usernames and passwords) and for any and all activities that occur under your account. You must notify us immediately of any unauthorized use or security breach."
            }
          ],
          [
            {
              "text": "User Access Level:",
              "bold": true
            },
            {
              "text": " Users may only access the portal designated for their role. Unauthorized attempts to gain administrative privileges or access other user types’ interfaces will result in immediate account termination."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "billing",
    "title": "3. Subscriptions, Fees, and Billing",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "Certain components of the Platform are available on a subscription basis. By signing up for a paid plan, you agree to pay the fees associated with your chosen tier (monthly, quarterly, or annually)."
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Payment Terms:",
              "bold": true
            },
            {
              "text": " All payments are processed securely via third-party billing providers (e.g., Paystack). You authorize us to charge your payment method for recurring subscription fees until canceled."
            }
          ],
          [
            {
              "text": "Free Trials:",
              "bold": true
            },
            {
              "text": " If you register for a free trial, we will make the Service available to you free of charge until the end of the trial period. Upon expiration, access to premium features will be suspended unless a paid subscription is activated."
            }
          ],
          [
            {
              "text": "Cancellation and Refunds:",
              "bold": true
            },
            {
              "text": " You may cancel your subscription at any time via your billing dashboard. Subscription fees are non-refundable except as required by law or as expressly stated in a specific promotion. Upon cancellation, you will retain access until the end of your billing cycle."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "educational-data",
    "title": "4. Educational Records and Compliance",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "Qefas Hub is designed to assist schools in managing student information, grades, attendance, and administrative records."
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Data Ownership:",
              "bold": true
            },
            {
              "text": " As between Qefas Hub and the school, the school retains ownership of all student and institutional data imported or generated through the Platform (“School Data”). Qefas Hub acts strictly as a data processor for School Data."
            }
          ],
          [
            {
              "text": "FERPA & COPPA Compliance:",
              "bold": true
            },
            {
              "text": " The school is responsible for obtaining any necessary parental consent for student accounts, particularly for students under the age of 13, in compliance with the Children’s Online Privacy Protection Act (COPPA), the Family Educational Rights and Privacy Act (FERPA), and applicable local privacy laws."
            }
          ],
          [
            {
              "text": "AI Scan & Reconciliation:",
              "bold": true
            },
            {
              "text": " The Platform may provide premium automated features, such as OCR/AI exam grading scanners. The final verification and reconciliation of any automatically extracted grades remain the absolute responsibility of the school and its certified teachers."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "conduct",
    "title": "5. Acceptable Use and Restrictions",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "You agree to use Qefas Hub solely for lawful educational and administrative purposes. You shall not:"
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Copy, modify, distribute, or reverse engineer any part of the Platform or source code."
            }
          ],
          [
            {
              "text": "Use automated scrapers, web spiders, or data mining software to extract contents, user listings, or institutional information from the Platform."
            }
          ],
          [
            {
              "text": "Attempt to probe, scan, or test the vulnerability of our systems, networks, or API interfaces without explicit authorization."
            }
          ],
          [
            {
              "text": "Upload or transmit files containing viruses, malware, trojan horses, or corrupted files designed to interrupt or damage Platform services."
            }
          ],
          [
            {
              "text": "Submit fraudulent grade sheets, attendance logs, or false identity credentials."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "intellectual-property",
    "title": "6. Intellectual Property Rights",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "All right, title, and interest in and to the Platform (excluding School Data), including the user interfaces, software code, platform architecture, design system, website copy, icons, illustrations, graphics, and trade marks are and will remain the exclusive property of Qefas Hub and its licensors."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "Nothing in these Terms grants you a license to use our trademarks, brand names, or logos without prior written consent."
          }
        ]
      }
    ]
  },
  {
    "id": "disclaimers",
    "title": "7. Warranty Disclaimers",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "THE SERVICE IS PROVIDED ON AN “AS IS” AND “AS AVAILABLE” BASIS. TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, QEFAS HUB DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, ACCURATE, FREE OF ERROR, OR THAT ANY DEFECTS WILL BE CORRECTED. DATA LOSS CAN OCCUR IN DIGITAL ECOSYSTEMS; CONSEQUENTLY, INSTITUTIONS ARE ADVISED TO KEEP INDEPENDENT BACKUPS OF CRITICAL RECORDS."
          }
        ]
      }
    ]
  },
  {
    "id": "liability",
    "title": "8. Limitation of Liability",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL QEFAS HUB, ITS DIRECTORS, EMPLOYEES, OR AFFILIATES BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING WITHOUT LIMITATION LOSS OF PROFITS, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, ARISING OUT OF OR IN CONNECTION WITH YOUR USE OF OR INABILITY TO USE THE PLATFORM."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "IN NO EVENT SHALL OUR TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS EXCEED THE TOTAL FEES PAID BY YOU TO QEFAS HUB FOR THE SERVICE DURING THE TWELVE (12) MONTHS IMMEDIATELY PRECEDING THE CLAIM."
          }
        ]
      }
    ]
  },
  {
    "id": "governing-law",
    "title": "9. Governing Law and Jurisdiction",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "These Terms and any dispute arising out of your use of the Platform shall be governed by and construed in accordance with the laws of the country where our headquarters are located, without regard to its conflict of law principles."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "You agree to submit to the personal and exclusive jurisdiction of the competent courts located therein to resolve any legal disputes or actions."
          }
        ]
      }
    ]
  },
  {
    "id": "changes",
    "title": "10. Changes to Terms",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We reserve the right to revise or update these Terms of Service at any time. If a revision is material, we will provide at least 30 days’ notice prior to any new terms taking effect by displaying a notice on our site or by sending an email."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "By continuing to access or use the Platform after those revisions become effective, you agree to be bound by the updated Terms."
          }
        ]
      }
    ]
  }
];

export const PRIVACY_META: LegalDocumentMeta = {
  "badge": "Security & Trust",
  "title": "Privacy Policy",
  "subtitle": "Your data trust is our highest priority. Learn how we manage, protect, and process educational information.",
  "lastUpdated": "June 4, 2026",
  "version": "Version 2.1",
  "summary": "This policy outlines our strict commitments under standard privacy regulations including FERPA, COPPA, and regional educational guidelines. Qefas Hub only processes personal details to perform contracted educational operations.",
  "footerNote": "Qefas Hub. All rights reserved. Data storage complies with international educational processing mandates.",
  "supportLabel": "Contact Privacy Team"
};

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    "id": "introduction",
    "title": "1. Introduction and Roles",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "At Qefas Hub, we are committed to protecting the privacy of educational institutions, administrators, teachers, students, and parents. This Privacy Policy describes how we collect, use, store, and share personal information through our platform."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "Data Controller vs. Data Processor:",
            "bold": true
          },
          {
            "text": " For the purposes of student educational records and institutional data uploaded by schools, the school or educational institution is the Data Controller. Qefas Hub acts strictly as the Data Processor, handling student data solely under the direct instructions and authorization of the subscribing school."
          }
        ]
      }
    ]
  },
  {
    "id": "information-collected",
    "title": "2. Information We Collect",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We collect information that you provide directly, as well as data automatically generated during your interactions with the Platform."
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Account Profile Data:",
              "bold": true
            },
            {
              "text": " Names, email addresses, phone numbers, role categories (Admin, Teacher, Student, Parent), and passwords."
            }
          ],
          [
            {
              "text": "Academic and Administrative Records:",
              "bold": true
            },
            {
              "text": " Gradebooks, assignments, attendance logs, exam schedules, class lists, and general school performance metrics uploaded by school staff."
            }
          ],
          [
            {
              "text": "Uploaded Media and Documents:",
              "bold": true
            },
            {
              "text": " Homework files, student avatars, and documents uploaded for analysis (such as exams uploaded for automated AI grade sheet scanning)."
            }
          ],
          [
            {
              "text": "Payment Information:",
              "bold": true
            },
            {
              "text": " Billing details and subscription tokens. Payment processing is handled by third-party processors (such as Paystack). We do not store raw card numbers on our servers."
            }
          ],
          [
            {
              "text": "Technical and Usage Data:",
              "bold": true
            },
            {
              "text": " IP addresses, browser types, device information, access times, and cookies to manage active login sessions and verify security tokens."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "how-we-use-data",
    "title": "3. How We Use Your Information",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We process personal and institutional data for the following legitimate business and educational purposes:"
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "To operate, maintain, and provide the core functions of the Platform."
            }
          ],
          [
            {
              "text": "To process exam files, recognize grading patterns via OCR/AI scanners, and generate performance analysis charts for schools."
            }
          ],
          [
            {
              "text": "To manage subscriptions, issue invoices, and complete secure billing updates."
            }
          ],
          [
            {
              "text": "To send critical system notifications, security updates, and transaction alerts."
            }
          ],
          [
            {
              "text": "To verify user identity, prevent unauthorized portal access, and detect fraudulent activities."
            }
          ],
          [
            {
              "text": "To provide technical and customer support."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "data-sharing",
    "title": "4. How Information Is Shared",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We do not sell, rent, or trade personal data to third parties for marketing or advertising. Data is only shared under the following conditions:"
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Within the School Ecosystem:",
              "bold": true
            },
            {
              "text": " Student grades, attendance, and performance logs are visible to authorized administrators, teachers, and their designated parents."
            }
          ],
          [
            {
              "text": "With Trusted Service Providers:",
              "bold": true
            },
            {
              "text": " We share data with hosting services, email delivery services, database backup systems, and billing providers who are contractually bound to protect the data."
            }
          ],
          [
            {
              "text": "Legal Obligations:",
              "bold": true
            },
            {
              "text": " We may disclose information if required to do so by law, court order, or governmental authorities to comply with safety and legal obligations."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "student-privacy",
    "title": "5. Student Privacy Compliance (COPPA & FERPA)",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "Because our Platform is utilized by schools to manage student information, we adhere strictly to student privacy standards:"
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "FERPA Compliance:",
              "bold": true
            },
            {
              "text": " We act as a “school official” under the Family Educational Rights and Privacy Act (FERPA). School Data remains under the direct control of the school administration, and we process it only for authorized educational activities."
            }
          ],
          [
            {
              "text": "COPPA Compliance:",
              "bold": true
            },
            {
              "text": " We rely on the school to obtain parental consent before students under the age of 13 utilize the Platform. We do not gather personal data from minors for commercial marketing."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "data-security",
    "title": "6. Data Security and Encryption",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We employ industry-standard administrative, physical, and technical safeguards to keep personal and institutional data secure:"
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Encryption:",
              "bold": true
            },
            {
              "text": " All network traffic between your device and the Platform is encrypted using Secure Socket Layer (SSL/TLS) protocols. Databases containing sensitive credentials, gradebooks, and records are encrypted at rest."
            }
          ],
          [
            {
              "text": "Access Control:",
              "bold": true
            },
            {
              "text": " Administrative access is restricted to verified personnel only. We utilize strict token verification middleware to confirm access rights for all portal routes."
            }
          ],
          [
            {
              "text": "Backup Mechanisms:",
              "bold": true
            },
            {
              "text": " Automatic incremental backups are conducted frequently and stored in secure, geographically redundant cloud instances to prevent data loss."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "retention-deletion",
    "title": "7. Data Retention and Deletion",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We store School Data for as long as the school maintains an active subscription with Qefas Hub."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "If a school cancels its account, we will retain the data for a standard grace period of 90 days to prevent accidental loss, after which the database records, uploaded papers, and account links will be permanently deleted or anonymized from our live servers, subject to backup rotation cycle latency."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "Individual users can request deactivation or permanent deletion of their account credentials and personal files at any time via our dedicated "
          },
          {
            "text": " User Data Deletion Request Page ",
            "href": "/data-deletion"
          },
          {
            "text": "."
          }
        ]
      }
    ]
  },
  {
    "id": "user-rights",
    "title": "8. User Rights and Choices",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "Users are entitled to rights concerning their personal details:"
          }
        ]
      },
      {
        "type": "ul",
        "items": [
          [
            {
              "text": "Access and Correction:",
              "bold": true
            },
            {
              "text": " Parents, teachers, and administrators can review and edit their account profile settings directly through the portal dashboards."
            }
          ],
          [
            {
              "text": "Data Portability:",
              "bold": true
            },
            {
              "text": " Schools can export their grades, rosters, and schedules in common formats (e.g., PDF, XLSX) directly from their portal settings."
            }
          ],
          [
            {
              "text": "Student Records Deletion:",
              "bold": true
            },
            {
              "text": " Requests to delete student accounts or modify academic records must be directed to the school administrator. As the processor, we cannot alter school records without official administrative request."
            }
          ]
        ]
      }
    ]
  },
  {
    "id": "changes",
    "title": "9. Policy Modifications",
    "blocks": [
      {
        "type": "p",
        "spans": [
          {
            "text": "We may update this Privacy Policy from time to time. When changes are made, we will adjust the “Last Updated” date at the top of this page."
          }
        ]
      },
      {
        "type": "p",
        "spans": [
          {
            "text": "For material changes affecting student data processing, we will provide additional notice or require re-consent via school administrators."
          }
        ]
      }
    ]
  }
];
