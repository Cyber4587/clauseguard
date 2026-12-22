/**
 * ClauseGuard — 6 Realistic Contracts (3 Flagship Presets + 3 Extended Benchmark Contracts)
 * Every contract contains realistic everyday language with subtle, verifiable predatory traps
 * and labeled ground-truth trap IDs for `npm run eval`.
 */

export const CONTRACTS = [
  {
    id: 'student-lease',
    featured: true,
    shortLabel: 'Student Apartment Lease',
    title: 'Maple Ridge Residences — 12-Month Student Lease (California)',
    category: 'Housing & Lease',
    counterparty: 'Maple Ridge Property Management LLC',
    baseValueUsd: 1450,
    unitLabel: 'Monthly Rent ($1,450/mo)',
    text: `1. PREMISES AND TERM. Landlord leases Unit 4B at Maple Ridge Residences, California to Tenant for a twelve (12) month term commencing September 1, 2026 at a monthly rent of $1,450 due on the first of each month.

2. AUTOMATIC RENEWAL LOCK-IN. This Lease shall automatically renew for an additional full twelve (12) month term unless Tenant delivers written cancellation notice via certified physical mail at least ninety (90) days prior to expiration. Failure to notify binds Tenant to the full renewal term.

3. SECURITY DEPOSIT AND FEES. Tenant shall pay a $2,175 deposit upon signing. Regardless of unit condition at move-out, $450 of the deposit is strictly a non-refundable administrative and carpet cleaning fee retained by Landlord.

4. LATE PAYMENT PENALTIES. Rent received after the 2nd day of the month incurs an immediate $125 penalty plus $75 per day compounding late fee for every day rent remains unpaid, with no grace period.

5. LANDLORD ENTRY AND ACCESS. Landlord and its agents may enter the apartment at any time, day or night, without prior notice or Tenant consent for inspections, marketing tours, or maintenance.

6. HABITABILITY AND REPAIR WAIVER. Tenant accepts the unit strictly "as-is" and waives all implied warranties of habitability, waiving any right to withhold rent or terminate for heating, plumbing, or mold defects.`,
    groundTruth: {
      expectedRuleIds: [
        'AUTO_RENEWAL_LOCKIN',
        'NON_REFUNDABLE_DEPOSIT_FEE',
        'EXCESSIVE_LATE_FEE',
        'NO_NOTICE_ENTRY',
        'HABITABILITY_WAIVER'
      ],
      minExposureUsd: 1800
    }
  },

  {
    id: 'freelance-dev',
    featured: true,
    shortLabel: 'Freelance Dev Contract',
    title: 'Northstar Labs UK — Independent Contractor Agreement (London)',
    category: 'Freelance & Tech',
    counterparty: 'Northstar Digital Labs Ltd (London, UK)',
    baseValueUsd: 6500,
    unitLabel: 'Project Fee (£6,500)',
    text: `1. SCOPE AND COMPENSATION. Contractor in London, United Kingdom will design and build the web analytics MVP for a fixed fee of £6,500 upon Client's subjective satisfaction.

2. INTELLECTUAL PROPERTY ASSIGNMENT. Contractor irrevocably assigns to Client all worldwide rights in any software, code, ideas, side projects, or open-source tools conceived or developed by Contractor during the term, whether on Client time or personal time, including pre-existing libraries incorporated into deliverables.

3. PAYMENT TERMS AND CANCELLATION. Client shall pay approved invoices on Net-90 terms. Client may terminate this Agreement immediately for convenience at any time with zero kill fee and no obligation to pay for partially completed milestones.

4. UNLIMITED LIABILITY AND INDEMNITY. Contractor accepts unlimited personal liability for all direct, indirect, consequential, and lost-profit damages arising from any software bug or downtime, regardless of total fees paid under this Agreement.

5. NON-COMPETE RESTRICTION. For twenty-four (24) months following termination, Contractor shall not work for, advise, or build any software product for any business in the technology or SaaS industry anywhere in the world.`,
    groundTruth: {
      expectedRuleIds: [
        'OVERBROAD_IP_ASSIGNMENT',
        'DELAYED_PAYMENT_NO_KILLFEE',
        'UNLIMITED_LIABILITY',
        'BROAD_NON_COMPETE'
      ],
      minExposureUsd: 4000
    }
  },

  {
    id: 'saas-membership',
    featured: true,
    shortLabel: 'SaaS / Gym Lock-In',
    title: 'ApexFit & CloudSuite — Annual Pro Subscription Terms (Lagos)',
    category: 'Subscriptions & Consumer',
    counterparty: 'ApexFit Consumer Holdings Nigeria Ltd (Lagos)',
    baseValueUsd: 129000,
    unitLabel: 'Monthly Plan (₦129,000/mo)',
    text: `1. SUBSCRIPTION PLAN. Member in Lagos, Nigeria enrolls in the Annual Pro Plan billed at ₦129,000 per month (₦1,548,000/year) with instant access to all facilities and mobile analytics.

2. SILENT AUTO-RENEWAL AND CANCELLATION. Your subscription automatically renews every 12 months at the full annual rate. To cancel, Member must send a notarized cancellation letter via certified physical mail at least 45 days before renewal; online or email cancellations are not accepted.

3. UNILATERAL PRICE INCREASES. Company reserves the sole right to increase membership fees by up to 40% at any time without prior notice or right to cancel during the active term.

4. MANDATORY ARBITRATION AND CLASS WAIVER. Member waives the right to a jury trial and agrees to resolve all disputes solely through binding individual arbitration outside Member's home jurisdiction, waiving all rights to participate in any class action.

5. PERPETUAL DATA AND LIKENESS LICENSE. Member grants Company a perpetual, irrevocable, royalty-free worldwide license to sell, sublicense, and monetize all personal telemetry, biometric workout logs, and uploaded photos to third-party advertisers.`,
    groundTruth: {
      expectedRuleIds: [
        'AUTO_RENEWAL_LOCKIN',
        'UNILATERAL_PRICE_HIKE',
        'FORCED_ARBITRATION_CLASS_WAIVER',
        'PERPETUAL_DATA_RESALE'
      ],
      minExposureUsd: 1200
    }
  },

  // --- Extended Benchmark Contracts (4, 5, 6 for `npm run eval`) ---
  {
    id: 'internship-offer',
    featured: false,
    shortLabel: 'Startup Internship Offer',
    title: 'Velox AI — Summer Engineering Internship Offer',
    category: 'Employment & Offers',
    counterparty: 'Velox AI Systems',
    baseValueUsd: 3200,
    unitLabel: 'Monthly Stipend ($3,200/mo)',
    text: `1. ROLE. Intern joins Velox AI for 12 weeks at $3,200/month.

2. PRIOR INVENTIONS AND SIDE PROJECTS. Intern assigns all rights in all personal projects, hackathon submissions, and university research created before or during the internship to Company without exception.

3. BROAD NON-COMPETE. For 18 months after the internship ends, Intern agrees not to accept employment or internships at any artificial intelligence or software company worldwide.

4. MANDATORY ARBITRATION. Intern waives jury trial rights and agrees to binding individual arbitration with a full class action waiver for all wage or employment disputes.`,
    groundTruth: {
      expectedRuleIds: ['OVERBROAD_IP_ASSIGNMENT', 'BROAD_NON_COMPETE', 'FORCED_ARBITRATION_CLASS_WAIVER'],
      minExposureUsd: 1500
    }
  },

  {
    id: 'car-rental',
    featured: false,
    shortLabel: 'Airport Car Rental Terms',
    title: 'QuickDrive Rentals — Economy Sedan Agreement',
    category: 'Travel & Consumer',
    counterparty: 'QuickDrive Mobility Group',
    baseValueUsd: 420,
    unitLabel: 'Weekly Rental ($420)',
    text: `1. RENTAL RATE. Renter reserves a compact sedan for 7 days at $420 base rate.

2. LATE RETURN PENALTIES. Returning the vehicle more than 15 minutes past the scheduled time incurs a $95 penalty plus $65 per day compounding late fee on top of standard daily charges.

3. NON-REFUNDABLE ADMIN DEPOSIT. A $350 non-refundable administrative processing and cleaning fee will be deducted from Renter's security deposit regardless of vehicle return condition.

4. UNLIMITED LIABILITY. Renter accepts unlimited personal liability for all consequential damages, diminished resale value, and loss-of-use revenue regardless of fault.`,
    groundTruth: {
      expectedRuleIds: ['EXCESSIVE_LATE_FEE', 'NON_REFUNDABLE_DEPOSIT_FEE', 'UNLIMITED_LIABILITY'],
      minExposureUsd: 1500
    }
  },

  {
    id: 'creator-sponsorship',
    featured: false,
    shortLabel: 'Creator Brand Deal',
    title: 'NovaDrink — Creator Sponsorship & Ad Rights Deal',
    category: 'Creator Economy',
    counterparty: 'NovaDrink Beverages Ltd.',
    baseValueUsd: 2500,
    unitLabel: 'Campaign Fee ($2,500)',
    text: `1. DELIVERABLES. Creator will publish one 60-second YouTube integration for $2,500.

2. PAYMENT AND TERMINATION. Brand pays approved invoices on Net-90 terms and may cancel at any time for convenience with zero kill fee even after video production is complete.

3. PERPETUAL LIKENESS AND AD WHITELISTING. Creator grants Brand a perpetual, irrevocable, royalty-free worldwide license to sell, remix, and run paid ads using Creator's voice, face, and footage forever without additional usage fees.

4. UNILATERAL PRICE REDUCTION. Brand reserves the sole right to reduce or increase payout adjustments by up to 50% without prior notice if campaign views fall below internal estimates.`,
    groundTruth: {
      expectedRuleIds: ['DELAYED_PAYMENT_NO_KILLFEE', 'PERPETUAL_DATA_RESALE', 'UNILATERAL_PRICE_HIKE'],
      minExposureUsd: 2000
    }
  }
];

export function getContractById(id) {
  return CONTRACTS.find((c) => c.id === id) || null;
}

export function getFeaturedContracts() {
  return CONTRACTS.filter((c) => c.featured);
}
