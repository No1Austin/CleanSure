// CleanSure public website policies and information pages.
// Edit section titles and paragraph text as needed.
// Keep page slugs and the [title, [[heading, paragraph], ...]] structure unchanged.
// Content reflects the described CleanSure service; verify deployed checkout behaviour before live use.

export const sections = {

  // ============================================================
  // PAGE: Terms of Service
  // URL: /terms-of-service
  // ============================================================
  "terms-of-service": [
    "Terms of Service",
    [
      // SECTION 1: Our services
      ["Our services", "CleanSure provides an online service for requesting residential, deep, move-in, move-out and commercial cleaning in Kitchener, Waterloo and Cambridge, Ontario. Availability, scope and scheduling depend on the booking details and cleaner assignment."],

      // SECTION 2: Booking requests
      ["Booking requests", "Provide accurate contact information, service address, requested tasks, property access instructions, and any relevant information about pets, allergies or safety hazards. Submitting a request does not guarantee a particular cleaner or appointment until the booking is confirmed."],

      // SECTION 3: Prices and payment
      ["Prices and payment", "Review the total, applicable taxes and payment instructions presented during checkout before authorizing payment. The checkout confirmation governs whether payment is collected at booking or a payment method is saved for a later authorized charge. Any additional amount requires your approval before it is charged."],

      // SECTION 4: Safe access and service scope
      ["Safe access and service scope", "Customers must provide lawful, safe access to the property and identify known hazards. Cleaners may decline work that presents an unreasonable safety risk or falls outside the agreed scope. Cleaning does not include repairs, hazardous-material removal or other specialist work unless expressly agreed."],

      // SECTION 5: Changes and cancellations
      ["Changes and cancellations", "For changes, cancellations or rescheduling, email support@cleansure.ca with your booking reference. Any cancellation charge must be disclosed and agreed to before it applies. See the Cancellation & Refund Policy for how requests are reviewed."],

      // SECTION 6: Service concerns
      ["Service concerns", "If a service does not match the agreed scope, contact support@cleansure.ca with the booking reference, details and relevant photographs. CleanSure will review the concern and determine an appropriate response, including possible corrective cleaning or a refund."],

      // SECTION 7: Legal rights and contact
      ["Legal rights and contact", "These terms do not limit rights or remedies that cannot be excluded under applicable Ontario or Canadian law. For questions about a booking or these terms, contact support@cleansure.ca."],

    ],
  ],

  // ============================================================
  // PAGE: Privacy Policy
  // URL: /privacy-policy
  // ============================================================
  "privacy-policy": [
    "Privacy Policy",
    [
      // SECTION 1: Information we collect
      ["Information we collect", "When you use CleanSure, we collect information you provide, including your name, email address, phone number, service address, booking details, property access instructions, information about pets or allergies, and any photographs you upload. Cleaner applicants may provide work history, availability, location and profile information."],

      // SECTION 2: Accounts and service records
      ["Accounts and service records", "Where account features are used, we process account identifiers and authentication information. We also maintain booking status, assigned cleaner details, job progress, support messages and service feedback to administer the service."],

      // SECTION 3: How we use information
      ["How we use information", "We use information to process booking requests, coordinate cleaners, communicate about appointments, support account access, handle payments and refunds, address disputes, improve website performance, and protect the security of our services."],

      // SECTION 4: Payment information
      ["Payment information", "CleanSure uses Stripe for payment-related services. Payment card details entered through Stripe are processed by Stripe; CleanSure uses transaction and payment-method references and status information needed to manage bookings and payments. Do not send card numbers by email."],

      // SECTION 5: Location and photographs
      ["Location and photographs", "If a cleaner chooses to permit location access for a job check-in or completion, location information can be used to verify the service event. CleanSure does not describe this feature as continuous live tracking. Uploaded property photographs are used to assess or perform the requested cleaning and resolve service concerns."],

      // SECTION 6: Technology providers
      ["Technology providers", "Our website and service use third-party providers for hosting, account functionality, analytics and payments, including Supabase, Google Analytics and Stripe. These providers may process information as needed to deliver their services."],

      // SECTION 7: Access, correction and privacy requests
      ["Access, correction and privacy requests", "To ask about personal information associated with your booking or account, request a correction, or raise a privacy concern, email support@cleansure.ca. We assess requests under applicable law and may need to verify your identity before disclosing account information."],

      // SECTION 8: Retention and security
      ["Retention and security", "We retain information for as long as reasonably needed to provide services, maintain records, resolve disputes and meet applicable legal obligations. We use technical and organizational safeguards appropriate to the information involved, but no online service can guarantee absolute security."],

      // SECTION 9: Policy updates
      ["Policy updates", "We may update this policy as our services and legal obligations change. The current version will be published on this website."],

    ],
  ],

  // ============================================================
  // PAGE: Cancellation & Refund Policy
  // URL: /cancellation-refund-policy
  // ============================================================
  "cancellation-refund-policy": [
    "Cancellation & Refund Policy",
    [
      // SECTION 1: Requesting a cancellation
      ["Requesting a cancellation", "To cancel or reschedule a cleaning, contact support@cleansure.ca and include your booking reference and requested change. We will review the request against the appointment status and any cancellation terms shown when the booking was placed."],

      // SECTION 2: Cancellation fees
      ["Cancellation fees", "CleanSure does not impose an undisclosed cancellation fee. Any applicable fee or deadline must be communicated and accepted as part of the booking terms before it is charged, subject to applicable consumer protection law."],

      // SECTION 3: Service complaints
      ["Service complaints", "If cleaning is incomplete, unsatisfactory or materially different from the agreed scope, email support@cleansure.ca with your booking reference, an explanation and photographs where helpful."],

      // SECTION 4: How resolutions are decided
      ["How resolutions are decided", "We review the booking details, agreed scope and available evidence. Depending on the circumstances, a resolution may include follow-up cleaning, a partial refund or a full refund. Your statutory rights remain in effect."],

      // SECTION 5: Approved refund timing
      ["Approved refund timing", "When a refund is approved, CleanSure aims to initiate it within 24 hours of approval. The time required for the credit to appear on your card or bank statement depends on the payment provider and financial institution."],

      // SECTION 6: Billing questions
      ["Billing questions", "For an unexpected or duplicate charge, contact support@cleansure.ca with the booking reference and charge details. Do not email your full payment card number."],

      // SECTION 7: Your rights
      ["Your rights", "Nothing in this policy limits consumer rights or remedies that cannot lawfully be waived under applicable law."],

    ],
  ],

  // ============================================================
  // PAGE: Booking & Payment Policy
  // URL: /booking-payment-policy
  // ============================================================
  "booking-payment-policy": [
    "Booking & Payment Policy",
    [
      // SECTION 1: Booking and quote
      ["Booking and quote", "Before confirming a booking, review the requested service, appointment information and the total amount displayed in Canadian dollars, including any applicable taxes."],

      // SECTION 2: Payment authorization
      ["Payment authorization", "CleanSure uses Stripe for secure payment handling. The checkout page indicates whether you are paying immediately or authorizing a saved payment method for a later charge. A booking is not treated as paid merely because card details were submitted."],

      // SECTION 3: Saved payment methods
      ["Saved payment methods", "Where checkout offers a save-card arrangement, your consent authorizes CleanSure to attempt the agreed charge when the service reaches the stated payment milestone. For bookings using cleaner-completion billing, that milestone is the assigned cleaner recording completion; separate customer confirmation is not required to initiate the authorized charge."],

      // SECTION 4: Changes to the agreed amount
      ["Changes to the agreed amount", "If the scope or price changes, CleanSure will seek your approval of the revised amount before processing an additional or increased charge."],

      // SECTION 5: Payment failures
      ["Payment failures", "A payment can be declined or require further authentication. If that occurs, CleanSure may contact you to complete payment through a secure method."],

      // SECTION 6: Receipts and billing support
      ["Receipts and billing support", "For a receipt, refund request or billing question, contact support@cleansure.ca with your booking reference. CleanSure does not request full card details by email."],

      // SECTION 7: Payment security
      ["Payment security", "Stripe processes card payments. Payment availability and timing may depend on the checkout flow used for your particular booking."],

    ],
  ],

  // ============================================================
  // PAGE: Cleaning Satisfaction Policy
  // URL: /cleaning-satisfaction-policy
  // ============================================================
  "cleaning-satisfaction-policy": [
    "Cleaning Satisfaction Policy",
    [
      // SECTION 1: Our commitment
      ["Our commitment", "CleanSure works to provide dependable cleaning services that reflect the tasks and scope agreed at booking."],

      // SECTION 2: What is included
      ["What is included", "The booked cleaning type and agreed tasks determine the service scope. Additional tasks, excessive conditions or specialist services may require a separate quote and customer approval."],

      // SECTION 3: Reporting a concern
      ["Reporting a concern", "If you are dissatisfied with a completed service, email support@cleansure.ca as soon as practical. Include the booking reference, areas of concern and supporting photographs where available."],

      // SECTION 4: Our review process
      ["Our review process", "CleanSure reviews the reported issue against the booking scope, available records and any information provided by the customer and cleaner."],

      // SECTION 5: Possible resolutions
      ["Possible resolutions", "Depending on the findings, CleanSure may offer a corrective visit, partial refund or full refund. The appropriate resolution depends on the circumstances and applicable law."],

      // SECTION 6: Existing conditions and safety
      ["Existing conditions and safety", "Pre-existing damage, permanent staining, ordinary wear, inaccessible areas and unsafe conditions may affect what can reasonably be cleaned. These matters are assessed against the agreed scope and do not remove statutory rights."],

    ],
  ],

  // ============================================================
  // PAGE: Cookie Policy
  // URL: /cookie-policy
  // ============================================================
  "cookie-policy": [
    "Cookie Policy",
    [
      // SECTION 1: About cookies and browser storage
      ["About cookies and browser storage", "CleanSure uses cookies and similar browser technologies to operate website features and understand how the site is used. These technologies can store small amounts of information in your browser or support secure interactions with service providers."],

      // SECTION 2: Essential website functions
      ["Essential website functions", "Authentication and session-related technologies support account access and website security. Restricting essential browser storage can prevent certain features from working correctly."],

      // SECTION 3: Google Analytics
      ["Google Analytics", "CleanSure uses Google Analytics to measure website traffic and interactions, such as page visits and general device or browser information. Analytics information helps us evaluate and improve the website."],

      // SECTION 4: Payment services
      ["Payment services", "CleanSure uses Stripe for payment-method setup and payment processing. Stripe can use cookies or related technologies for security, fraud detection and transaction handling."],

      // SECTION 5: Third-party technologies
      ["Third-party technologies", "Google Analytics, Stripe and Supabase support analytics, payment and account functionality respectively. Their technologies and data handling are governed by their applicable policies."],

      // SECTION 6: Managing cookies
      ["Managing cookies", "You can review, block or delete cookies through your browser settings. Blocking some technologies may affect login, checkout or other website features. Browser settings do not necessarily prevent all forms of analytics or data processing."],

      // SECTION 7: Changes to this policy
      ["Changes to this policy", "We may update this policy as our website and service providers change. The current version will be available on this page."],

      // SECTION 8: Contact
      ["Contact", "For questions about cookies or privacy, contact support@cleansure.ca."],

    ],
  ],

  // ============================================================
  // PAGE: Cleaner Terms & Professional Standards
  // URL: /cleaner-terms
  // ============================================================
  "cleaner-terms": [
    "Cleaner Terms & Professional Standards",
    [
      // SECTION 1: Applications and approval
      ["Applications and approval", "People interested in cleaning opportunities can apply through CleanSure. Applying does not guarantee approval, access to assignments or a particular amount of work. Account access may require identity and application verification."],

      // SECTION 2: Accurate information
      ["Accurate information", "Applicants and cleaners must provide truthful contact details, experience, availability and other requested information, and keep their profiles current."],

      // SECTION 3: Professional conduct
      ["Professional conduct", "Cleaners are expected to arrive as agreed, communicate professionally, respect customer property and privacy, and complete only work they can perform safely and competently."],

      // SECTION 4: Safety and equipment
      ["Safety and equipment", "Cleaners must follow applicable safety requirements, use appropriate protective equipment, report hazards and avoid unsafe tasks. Equipment requirements may vary by assignment."],

      // SECTION 5: Customer information
      ["Customer information", "Customer addresses, photographs, access instructions and other booking information may be used only to perform assigned work and must not be disclosed or reused for unrelated purposes."],

      // SECTION 6: Accepting and completing jobs
      ["Accepting and completing jobs", "Only accept assignments you intend and are able to complete. Record work start and completion accurately. Where location verification is requested, device permission is required; false job records are prohibited."],

      // SECTION 7: Earnings and payment arrangements
      ["Earnings and payment arrangements", "Assignment-specific earnings and payment arrangements are communicated through the cleaner workflow or a separate agreement. Any applicable employment or contractor terms, deductions and statutory obligations are governed by the actual agreement and applicable law."],

      // SECTION 8: Concerns and account access
      ["Concerns and account access", "Report safety incidents, booking disputes and suspected misuse to support@cleansure.ca. CleanSure may restrict access while reviewing safety, fraud or policy concerns, subject to applicable law."],

    ],
  ],

  // ============================================================
  // PAGE: About CleanSure
  // URL: /about
  // ============================================================
  "about": [
    "About CleanSure",
    [
      // SECTION 1: Who we are
      ["Who we are", "CleanSure is a cleaning-service platform serving Kitchener, Waterloo and Cambridge, Ontario. We help customers request residential, deep, move-in, move-out and commercial cleaning."],

      // SECTION 2: How CleanSure works
      ["How CleanSure works", "Customers submit cleaning details and receive booking information through the website. Cleaner assignments and service progress are managed through CleanSure's booking workflow."],

      // SECTION 3: Our focus
      ["Our focus", "We focus on convenient booking, clear service expectations, professional cleaning standards and responsive customer support."],

      // SECTION 4: Get in touch
      ["Get in touch", "For questions about our services or an existing booking, email support@cleansure.ca."],

    ],
  ],

  // ============================================================
  // PAGE: Contact CleanSure
  // URL: /contact
  // ============================================================
  "contact": [
    "Contact CleanSure",
    [
      // SECTION 1: Customer support
      ["Customer support", "Email support@cleansure.ca for booking questions, service concerns, cancellations, payment inquiries and refund requests. Include your booking reference whenever possible."],

      // SECTION 2: Service area
      ["Service area", "CleanSure serves Kitchener, Waterloo and Cambridge, Ontario, Canada."],

      // SECTION 3: Cleaner applications
      ["Cleaner applications", "If you are interested in cleaning opportunities, use the cleaner application option on the CleanSure website. For questions about an existing application, contact support@cleansure.ca."],

      // SECTION 4: Privacy inquiries
      ["Privacy inquiries", "For questions about personal information or privacy requests, email support@cleansure.ca."],

      // SECTION 5: Website
      ["Website", "Visit https://cleansure.ca for cleaning requests and account access."],

    ],
  ],
};
