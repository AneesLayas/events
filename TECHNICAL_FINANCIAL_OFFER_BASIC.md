# TECHNICAL & FINANCIAL OFFER
## Event Organizer SaaS Platform

---

**Document Reference:** EO-OFFER-2026-001  
**Date:** June 24, 2026  
**Valid Until:** August 24, 2026  
**Currency:** Libyan Dinar (LYD)

---

## TABLE OF CONTENTS

1. Executive Summary
2. Company Overview
3. Technical Proposal
4. Financial Proposal
5. Service Level Agreement
6. Implementation Timeline
7. Terms & Conditions
8. Acceptance

---

## 1. EXECUTIVE SUMMARY

This document presents a comprehensive technical and financial offer for the **Event Organizer SaaS Platform** - a complete event management solution designed for companies that regularly organize events with doctor invitations, automated communications, QR-based check-ins, and real-time reporting.

Our platform provides:
- **Centralized event management** with multi-event support
- **Automated doctor invitations** via WhatsApp and professional letters
- **Secure QR code check-in system** with mobile scanning
- **Real-time dashboards** and comprehensive reporting
- **Full Arabic and English support** with RTL interface

This offer includes the **BASIC Package** with complete technical specifications, financial details, and service commitments.

---

## 2. COMPANY OVERVIEW

### 2.1 About Our Solution

The Event Organizer platform is a modern, cloud-based SaaS application built with cutting-edge technology:

- **Framework:** Next.js 16 with React 19
- **Database:** PostgreSQL with Prisma ORM
- **Queue Management:** Redis with BullMQ
- **Authentication:** NextAuth.js v5
- **Internationalization:** English + Arabic (RTL)
- **Security:** HMAC-SHA256, encrypted tokens, role-based access

### 2.2 Key Capabilities

✅ **Multi-Event Management** - Organize and manage multiple events simultaneously  
✅ **Doctor Database** - Comprehensive doctor profiles with WhatsApp integration  
✅ **Automated Dispatch** - WhatsApp messaging with delivery tracking  
✅ **Professional Invitations** - PDF letter generation with QR codes  
✅ **QR Check-in System** - Mobile scanner with two-step validation  
✅ **Real-time Analytics** - Live dashboards and comprehensive reports  
✅ **Role-Based Access** - Admin, Med Rep, and Viewer permissions  
✅ **Complete Audit Trail** - Every action logged for compliance  

---

## 3. TECHNICAL PROPOSAL

### 3.1 BASIC Package - Technical Specifications

#### 3.1.1 Core Platform Features

| Component | Specification |
|-----------|--------------|
| **Events Management** | Up to 2 events per month |
| **Doctor Database** | Up to 300 doctor records |
| **User Accounts** | 1 Admin, 5 Med Reps, 2 Viewers |
| **QR Code System** | Unlimited QR generation with signed tokens |
| **Check-in System** | Mobile scanner with validate→confirm workflow |
| **Dashboard** | Real-time metrics and basic reporting |
| **Data Export** | CSV and Excel format export |
| **Languages** | English and Arabic with RTL support |
| **Storage** | 10 GB cloud storage |

#### 3.1.2 Technical Architecture

**Application Stack:**
- **Frontend:** React 19 with Next.js 16 (App Router)
- **Backend:** Next.js API Routes
- **Database:** PostgreSQL 15+ with connection pooling
- **Cache/Queue:** Redis for real-time processing
- **Authentication:** NextAuth.js v5 with session management
- **Validation:** Zod schema validation
- **Internationalization:** next-intl for i18n

**Security Features:**
- Encrypted, non-clickable QR tokens (prevents auto check-in)
- HMAC-SHA256 webhook verification
- Role-based access control (RBAC)
- Server-side event scoping enforcement
- Complete audit logging for all check-in attempts
- Automatic token revocation on reschedule
- GET requests never mutate state
- Rate limiting on all API endpoints

**Data Models:**
- Users (Admin, Med Rep, Viewer roles)
- Doctors (with WhatsApp opt-in management)
- Events (multi-day support with capacity limits)
- Event Registrations (doctor-event assignments)
- Scheduled Days (per-day attendance tracking)
- Check-in Logs (complete audit trail)

#### 3.1.3 Infrastructure

| Component | Specification |
|-----------|--------------|
| **Hosting** | Cloud VPS (99.5% uptime SLA) |
| **Database** | PostgreSQL with automated backups |
| **Cache** | Redis for queue management |
| **SSL** | TLS/SSL encryption |
| **Backups** | Daily automated backups (30-day retention) |
| **Monitoring** | 24/7 system monitoring & alerts |
| **CDN** | Static asset optimization |

#### 3.1.4 Monthly Support & Maintenance Included

| Service | Details |
|---------|---------|
| **System Monitoring** | 24/7 uptime monitoring with instant alerts |
| **Bug Fixes** | Priority resolution of any system issues |
| **Security Updates** | Latest security patches applied immediately |
| **Performance Optimization** | Database query optimization & server tuning |
| **Feature Updates** | Regular platform improvements & new features |
| **Technical Support** | Email support during business hours |
| **Data Backups** | Daily automated backups with 30-day retention |
| **SSL Certificate** | Continuous SSL/TLS certificate management |
| **Database Maintenance** | Regular optimization, indexing & cleanup |
| **Server Management** | Infrastructure management, scaling & updates |
| **Disaster Recovery** | Backup restoration & system recovery procedures |

#### 3.1.5 Integration Capabilities

**WhatsApp Integration:**
- Meta Cloud API integration
- Automated invitation dispatch
- Delivery status tracking (Sent → Delivered → Read)
- Webhook signature verification
- Rate limiting and retry logic
- Opt-in/opt-out management

**Data Import/Export:**
- CSV bulk import for doctors
- Excel export for reports
- Data validation during import
- Error handling for failed records

#### 3.1.6 User Roles & Permissions

**Admin (1 user):**
- Full system access
- Event creation and management
- Doctor database management
- User account management
- Report generation and export
- System configuration

**Med Rep (5 users):**
- Event assignment by Admin
- QR code scanning via mobile
- Manual check-in capability
- View assigned doctors
- Basic event information access
- Check-in audit trail

**Viewer (2 users):**
- Read-only access to dashboards
- Report viewing
- No modification capabilities
- Analytics access

---

### 3.2 Optional Add-On Services

#### 3.2.1 WhatsApp Messaging System
**Price: 1,000 LYD/month**

**Technical Specifications:**
- Meta Cloud API integration
- Message queue with BullMQ + Redis
- HMAC-SHA256 webhook verification
- Delivery tracking (Sent → Delivered → Read → Failed)
- Rate limiting: 80 messages/second
- Automatic retry for failed messages (3 attempts)
- Template message support
- Doctor opt-in/opt-out management
- Message logging and audit trail

**Message Limits:**
- Up to 1,000 messages/month included
- Additional messages: 150 LYD per 1,000 messages

**Technical Requirements:**
- WhatsApp Business Account approval
- Meta developer account
- Phone number verification
- Message template approval by Meta

---

#### 3.2.2 Invitation Letter Generation
**Price: 500 LYD/month**

**Technical Specifications:**
- PDF generation engine
- Professional template design
- Dynamic data population (doctor name, event details, dates, location)
- QR code embedding in letter
- Company branding integration
- Clickable location URL
- Multi-language support (Arabic/English)
- Letter preview before generation
- Print-ready formatting (A4 size)
- Individual letter download

**Template Features:**
- Company logo placement
- Event name and description
- Doctor personalization
- Date and time details
- Location with Google Maps link
- QR code for check-in
- Contact information
- Professional formatting

---

#### 3.2.3 Batch Letter Processing
**Price: 500 LYD/month**

**Technical Specifications:**
- Bulk PDF generation engine
- Asynchronous batch processing
- Progress tracking with real-time updates
- ZIP file packaging for download
- Error handling for failed generations
- Batch queue management
- Scheduled batch jobs support
- Memory-efficient processing

**Batch Limits:**
- Up to 100 letters per batch
- Up to 10 batches per month
- Concurrent batch processing (max 2 simultaneous)

**Features:**
- Select doctors by event
- Filter by specialty or date
- Preview batch before processing
- Download individual letters or ZIP package
- Batch processing history
- Failed generation retry

---

#### 3.2.4 Advanced Analytics Suite
**Price: 600 LYD/month**

**Technical Specifications:**
- Custom dashboard builder
- Advanced filtering engine
- Data aggregation and segmentation
- Trend analysis algorithms
- Export to PDF/PPT formats
- Scheduled report generation
- Custom date range queries
- Comparative analysis tools

**Analytics Features:**
- Doctor attendance patterns
- Event performance metrics
- Check-in rate trends
- Dispatch success rates
- No-show analysis
- Peak attendance times
- Med Rep performance
- Monthly/yearly comparisons

---

#### 3.2.5 Additional Resources

| Resource | Price | Specification |
|----------|-------|--------------|
| Extra Event | 400 LYD/event | Beyond 2 monthly events limit |
| Extra Med Rep | 150 LYD/month | Additional scanner user |
| Extra Admin | 200 LYD/month | Additional admin user |
| Extra Viewer | 100 LYD/month | Additional read-only user |
| Extra 100 Doctors | 150 LYD/month | Beyond 300 doctor limit |
| Storage (10 GB) | 100 LYD/month | Additional cloud storage |

---

## 4. FINANCIAL PROPOSAL

### 4.1 BASIC Package Pricing

#### Monthly Subscription

| Component | Price (LYD) |
|-----------|------------|
| **Core Platform License** | 1,800 LYD/month |
| **Monthly Support & Maintenance** | 700 LYD/month |
| **TOTAL MONTHLY COST** | **2,500 LYD/month** |

#### Annual Subscription (Recommended)

| Component | Price (LYD) |
|-----------|------------|
| **Annual Platform License** | 18,000 LYD/year |
| **Annual Support & Maintenance** | 7,000 LYD/year |
| **Subtotal** | 25,000 LYD/year |
| **Annual Discount (17%)** | -5,000 LYD |
| **TOTAL ANNUAL COST** | **20,000 LYD/year** |

**Annual Savings: 5,000 LYD (equivalent to 2 months free)**

---

### 4.2 Optional Add-Ons Pricing

#### Monthly Add-Ons

| Add-On Service | Monthly Price (LYD) |
|----------------|-------------------|
| WhatsApp Messaging (1,000 msg) | 1,000 LYD |
| Invitation Letter Generation | 500 LYD |
| Batch Letter Processing | 500 LYD |
| Advanced Analytics Suite | 600 LYD |
| Storage Expansion (10 GB) | 100 LYD |

#### Per-Unit Add-Ons

| Resource | Unit Price (LYD) |
|----------|-----------------|
| Extra Event | 400 LYD/event |
| Extra Med Rep | 150 LYD/month |
| Extra Admin | 200 LYD/month |
| Extra Viewer | 100 LYD/month |
| Extra 100 Doctors | 150 LYD/month |
| Additional WhatsApp Messages | 150 LYD/1,000 msg |

---

### 4.3 Recommended Package Configurations

#### Configuration A: Basic with Communication
**Monthly Cost: 4,500 LYD**

| Component | Price |
|-----------|-------|
| BASIC Package | 2,500 LYD |
| WhatsApp Messaging | 1,000 LYD |
| Invitation Letter Generation | 500 LYD |
| Batch Letter Processing | 500 LYD |

#### Configuration B: Basic with Full Features
**Monthly Cost: 5,100 LYD**

| Component | Price |
|-----------|-------|
| BASIC Package | 2,500 LYD |
| WhatsApp Messaging | 1,000 LYD |
| Invitation Letter Generation | 500 LYD |
| Batch Letter Processing | 500 LYD |
| Advanced Analytics | 600 LYD |

#### Configuration C: Basic - Extended Events
**Monthly Cost: 4,100 LYD**

| Component | Price |
|-----------|-------|
| BASIC Package | 2,500 LYD |
| WhatsApp Messaging | 1,000 LYD |
| Extra Events (4 events) | 800 LYD |
| Invitation Letter Generation | 500 LYD |
| Batch Letter Processing | 500 LYD |

---

### 4.4 One-Time Setup & Onboarding

| Service | Price (LYD) | Description |
|---------|------------|-------------|
| **Platform Setup & Configuration** | 1,000 LYD | Server setup, domain, SSL, database |
| **WhatsApp API Integration** | 500 LYD | Meta API setup & testing (if applicable) |
| **Initial Training Session** | 500 LYD | 4-hour hands-on training |
| **Company Branding Setup** | 300 LYD | Logo, colors, customization |
| **Data Import Assistance** | 200 LYD | Initial doctor/event data import |
| **TOTAL SETUP COST** | **2,500 LYD** | One-time fee |

---

### 4.5 Payment Schedule

#### Monthly Payment
- Invoice issued on 1st of each month
- Payment due within 7 days
- Payment methods: Bank transfer, Cash
- Late payment: 7-day grace period, then service suspension

#### Annual Payment
- Invoice issued before contract start
- Payment due within 14 days
- 17% discount applied automatically
- Payment methods: Bank transfer

---

## 5. SERVICE LEVEL AGREEMENT (SLA)

### 5.1 Uptime Guarantee

| Metric | Commitment |
|--------|-----------|
| **Platform Uptime** | 99.5% monthly |
| **Scheduled Maintenance** | Maximum 4 hours/month (announced 7 days in advance) |
| **Backup Success Rate** | 99.9% |

### 5.2 Support Response Times

| Priority Level | Response Time | Resolution Time |
|---------------|---------------|----------------|
| **Critical** (System down) | 2 hours | 8 hours |
| **High** (Major feature broken) | 4 hours | 24 hours |
| **Medium** (Minor issue) | 8 hours | 48 hours |
| **Low** (Feature request) | 24 hours | 7 days |

### 5.3 Data Protection

| Aspect | Policy |
|--------|--------|
| **Backup Frequency** | Daily automated backups |
| **Backup Retention** | 30 days |
| **Data Encryption** | TLS/SSL in transit, encryption at rest |
| **Access Control** | Role-based access with audit logging |
| **Data Ownership** | Client owns all data |
| **Data Export** | Available upon request (CSV/JSON) |
| **Data Deletion** | Within 30 days of contract termination |

### 5.4 Maintenance Windows

- **Regular Maintenance:** Sundays 02:00-06:00 (Libya time)
- **Emergency Maintenance:** As needed (immediate notification)
- **Feature Updates:** Monthly (no downtime expected)
- **Security Patches:** Applied immediately (minimal downtime)

---

## 6. IMPLEMENTATION TIMELINE

### Phase 1: Setup & Configuration (Week 1-2)

| Task | Duration | Deliverable |
|------|----------|-------------|
| Server provisioning | 1-2 days | Production server ready |
| Database setup | 1 day | PostgreSQL configured |
| SSL certificate installation | 1 day | HTTPS enabled |
| Domain configuration | 1 day | Custom domain active |
| Platform deployment | 1-2 days | Application live |
| WhatsApp API setup | 2-3 days | Messaging ready (if applicable) |

### Phase 2: Customization & Training (Week 2-3)

| Task | Duration | Deliverable |
|------|----------|-------------|
| Company branding | 1 day | Logo & colors applied |
| User account creation | 1 day | Admin & staff accounts ready |
| Initial data import | 1-2 days | Doctors/events imported |
| Admin training | 4 hours | Admin team trained |
| Med Rep training | 2 hours | Med Reps trained on scanner |
| Documentation delivery | 1 day | User manuals provided |

### Phase 3: Testing & Go-Live (Week 3-4)

| Task | Duration | Deliverable |
|------|----------|-------------|
| System testing | 2 days | All features verified |
| User acceptance testing | 2-3 days | Client approval |
| First event preparation | 1-2 days | Event configured & ready |
| Go-live support | Event day | On-call support during event |
| Handover & documentation | 1 day | Complete handover |

**Total Implementation Time: 3-4 weeks**

---

## 7. TERMS & CONDITIONS

### 7.1 Contract Duration
- **Minimum Commitment:** 1 month
- **Standard Contract:** 12 months (with 17% discount)
- **Auto-Renewal:** Monthly contracts auto-renew unless cancelled
- **Notice Period:** 30 days written notice for cancellation

### 7.2 Payment Terms
- **Billing Cycle:** Monthly in advance or annual prepayment
- **Payment Methods:** Bank transfer (local Libyan banks), Cash
- **Late Payment:** 7-day grace period, then 30 LYD/day late fee
- **Service Suspension:** After 15 days of non-payment
- **Account Termination:** After 30 days of non-payment

### 7.3 Service Modifications
- **Upgrade:** Can upgrade at any time (pro-rated billing)
- **Downgrade:** Can downgrade at end of billing cycle
- **Add-Ons:** Can add/remove monthly add-ons with 7 days notice
- **Price Changes:** 60 days notice for any price changes

### 7.4 Data & Privacy
- **Data Ownership:** Client retains full ownership of all data
- **Data Export:** Available in CSV/JSON format upon request
- **Data Retention:** 30 days after contract termination
- **Data Deletion:** Complete deletion within 30 days of request
- **Confidentiality:** All client data treated as confidential
- **Compliance:** Compliant with data protection regulations

### 7.5 Liability & Warranty
- **Service Warranty:** 99.5% uptime guarantee
- **Data Loss:** Covered by daily backups
- **Liability Limit:** Limited to monthly subscription fee
- **Force Majeure:** Not liable for events beyond reasonable control
- **Third-Party Services:** WhatsApp API subject to Meta's terms

### 7.6 Intellectual Property
- **Platform Ownership:** All software remains our intellectual property
- **Client Data:** Client owns all data entered into the system
- **Customizations:** Custom development owned by client
- **License:** Non-exclusive, non-transferable usage license

### 7.7 Termination
- **By Client:** 30 days written notice required
- **By Provider:** 30 days notice for material breach
- **Immediate Termination:** For illegal use or security violations
- **Data Export:** Provided within 7 days of termination
- **Final Invoice:** Pro-rated for remaining period

---

## 8. ACCEPTANCE

### 8.1 Offer Validity
This offer is valid for **60 days** from the date of issue (June 24, 2026).

### 8.2 Acceptance Process
To accept this offer:
1. Sign and date this document
2. Return signed copy to our office
3. Pay setup fee (2,500 LYD)
4. Implementation will begin within 2 business days

### 8.3 Client Information

**Company Name:** ________________________________

**Contact Person:** ________________________________

**Email:** ________________________________

**Phone:** ________________________________

**Address:** ________________________________

---

### 8.4 Signature & Acceptance

By signing below, the client agrees to the terms and conditions outlined in this technical and financial offer.

**Client Signature:** ________________________________

**Name:** ________________________________

**Title:** ________________________________

**Date:** ________________________________

**Company Stamp:**

---

### 8.5 Provider Information

**Company:** Event Organizer Platform  
**Address:** [Your Address]  
**Phone:** [Your Phone]  
**Email:** [Your Email]  
**Website:** [Your Website]  

**Provider Signature:** ________________________________

**Name:** ________________________________

**Title:** ________________________________

**Date:** ________________________________

**Company Stamp:**

---

## APPENDIX A: Technical Specifications Summary

### Database Schema
- Users table with role-based access
- Doctors table with WhatsApp opt-in
- Events table with multi-day support
- Event Registrations with QR tokens
- Scheduled Days for attendance tracking
- Check-in Logs for audit trail

### API Endpoints
- Authentication: /api/auth/*
- Events: CRUD operations
- Doctors: CRUD operations
- Check-in: Validate, Confirm, Manual
- WhatsApp Webhooks: /api/webhooks/whatsapp
- Reports: Dashboard metrics

### Security Features
- Encrypted QR tokens (signed, non-clickable)
- HMAC-SHA256 webhook verification
- Rate limiting on all endpoints
- Role-based access control
- Server-side event scoping
- Complete audit logging
- CSRF protection
- Session management

### Performance Metrics
- Page load time: < 2 seconds
- API response time: < 500ms
- QR scan validation: < 1 second
- Concurrent users: Up to 500
- Database queries: Optimized with indexes

---

## APPENDIX B: Support Contact Information

### Technical Support
- **Email:** support@[yourdomain].com
- **Phone:** [+218 XXX XXX XXX]
- **Hours:** Sunday-Thursday, 08:00-18:00 (Libya time)
- **Emergency:** Available 24/7 for critical issues

### Account Management
- **Email:** accounts@[yourdomain].com
- **Phone:** [+218 XXX XXX XXX]
- **Hours:** Sunday-Thursday, 09:00-17:00 (Libya time)

### Billing Inquiries
- **Email:** billing@[yourdomain].com
- **Phone:** [+218 XXX XXX XXX]
- **Hours:** Sunday-Thursday, 09:00-16:00 (Libya time)

---

**Document End**

*Thank you for considering our Event Organizer SaaS Platform. We look forward to partnering with you to deliver exceptional event management experiences.*

---

**Prepared by:**  
Event Organizer Platform Team  
Date: June 24, 2026  
Document Version: 1.0
