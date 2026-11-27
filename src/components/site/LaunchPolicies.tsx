import { Link } from "@tanstack/react-router";

export function LaunchPolicies(){
 return <section className="mx-auto max-w-4xl space-y-12 px-5 py-16">
  <article id="privacy" className="scroll-mt-24 space-y-4">
   <h2 className="font-display text-4xl">Privacy notice</h2>
   <p>Ranjeet Consultancy, operating under the Integra360 brand, uses this website to receive business enquiries and provide authorized access to a private work platform. Public individual registration, paid downloads and checkout are not available at this launch stage.</p>
   <h3 className="font-semibold">Information we receive</h3>
   <p>General enquiries request your name, email, optional organisation, division and message. Physical service enquiries request your name, phone number, optional email, work location, service type, optional workforce quantity and start date, and work description. We also process account and authentication information for approved workspace users. Hosting and authentication services may process technical connection and security information.</p>
   <h3 className="font-semibold">Why we use it</h3>
   <p>We use enquiry information to assess your requirements, respond to you, coordinate requested services, maintain relevant business records and protect the website against abuse. Please submit only information needed for your request. Do not send passwords, identity documents, banking details, medical information or confidential third-party records through public forms.</p>
   <h3 className="font-semibold">Access and sharing</h3>
   <p>General enquiries are restricted to the platform owner in the application. Relevant physical service enquiry details may be shared with an authorized delivery partner when assigned for your request. Hosting, database and authentication service providers process information to operate the website. Disclosure may also be necessary where required by law. Private workspaces use role and company-based access controls; no system can guarantee absolute security.</p>
   <h3 className="font-semibold">Retention and your requests</h3>
   <p>We aim to retain information only for as long as needed to handle an enquiry, maintain a legitimate business record, resolve a dispute or meet applicable legal obligations. You may request access, correction, deletion, withdrawal of consent or raise a privacy concern using the contact form, subject to applicable law. We may need to verify your identity before acting. Withdrawing consent may prevent us from continuing to process your request.</p>
   <h3 className="font-semibold">Contact and children</h3>
   <p>This website is intended for adult users and business representatives. Do not submit children's personal information. For privacy questions, contact Ranjeet Consultancy at Panchwati nagar, Rajgir Nalanda 803116, India, email abhaynopresent123@gmail.com or phone +91 8210650120. You may also use the <Link to="/contact" className="text-primary underline">enquiry form</Link> and begin your message with “Privacy request”.</p>
  </article>
  <article id="terms" className="scroll-mt-24 space-y-4">
   <h2 className="font-display text-4xl">Website and service terms</h2>
   <p>This website is operated by Ranjeet Consultancy under the Integra360 brand and describes its intended consultancy and service capabilities. An enquiry is a request for discussion, not a binding quotation, employment offer, contract award, promise of deployment, or guarantee of eligibility for a tender.</p>
   <h3 className="font-semibold">Engagements</h3>
   <p>Any actual engagement requires separately agreed scope, contracting party, fees, taxes, timelines, responsibilities, qualifications and applicable law. Services are subject to availability and necessary licences, professional qualifications and approvals. Legal, tax, financial and engineering matters requiring licensed or qualified professional judgment must be reviewed by the appropriate professionals.</p>
   <h3 className="font-semibold">Information and permitted use</h3>
   <p>General website content is informational. Verify tender notices and amendments at their official source. Do not use the website to submit false information, spam, unlawful content, malware or material you are not authorized to disclose. Workspace access is personal and may be restricted when permissions are withdrawn or misuse is identified.</p>
   <h3 className="font-semibold">Digital services and payments</h3>
   <p>Public AI access, paid exports and payment collection are not enabled at this stage. No payment is required to submit an enquiry. Future paid services will require separately disclosed prices, delivery conditions and refund terms before purchase. Nothing here limits rights that cannot lawfully be excluded.</p>
   <p>For questions about these terms, email abhaynopresent123@gmail.com, call +91 8210650120, or use the <Link to="/contact" className="text-primary underline">enquiry form</Link>.</p>
  </article>
 </section>;
}
