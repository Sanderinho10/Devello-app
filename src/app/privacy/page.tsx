import type { Metadata } from "next";
import Link from "next/link";
import { Del, Ramme, UnderleverandorTabell } from "../personvern/Ramme";
import { LAGRING, SELSKAP, SIST_ENDRET } from "../personvern/fakta";

export const metadata: Metadata = {
  title: "Privacy policy · Devello",
  description: "How Devello and the Devello Montør app process personal data.",
};

/**
 * English version of /personvern. Keep the two in step: the facts live in
 * ../personvern/fakta.ts, the wording here mirrors the Norwegian page.
 */
export default function PrivacyPage() {
  return (
    <Ramme annetSpraak={{ href: "/personvern", tekst: "Norsk" }}>
      <div lang="en">
        <h2 style={{ margin: 0 }}>Privacy policy</h2>
        <p className="muted" style={{ margin: "6px 0 0" }}>
          For Devello (app.devello.no) and the Devello Montør app. Last updated {SIST_ENDRET}. The Norwegian version
          is the original.
        </p>

        <Del tittel="In short">
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>Devello is a management system for trade and construction businesses. The businesses are our customers.</li>
            <li>
              The data a business enters about its employees and its own customers belongs to that business. We process
              it on the business&apos;s behalf.
            </li>
            <li>We never sell data, and we do not use it for advertising.</li>
            <li>The app does not collect location and has no tracking or analytics tools.</li>
            <li>AI writes drafts. A person reviews and sends them. The AI never sends anything on its own.</li>
          </ul>
        </Del>

        <Del tittel="Who is responsible">
          <p>
            {SELSKAP.navn} (org. no. {SELSKAP.orgnr}), {SELSKAP.adresse}, Norway. Email:{" "}
            <a href={`mailto:${SELSKAP.epost}`}>{SELSKAP.epost}</a>.
          </p>
          <p>Who decides over the data depends on who you are:</p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>
              <strong>If you work for a business that uses Devello</strong>, or are a customer of one, that business is
              the controller. Devello is a processor and follows the business&apos;s instructions.
            </li>
            <li>
              <strong>If you are the contact person for a business that is our customer</strong>, Devello is the
              controller for the data we need to have you as a customer: name, email, phone, billing and your messages
              to us.
            </li>
          </ul>
        </Del>

        <Del tittel="What we process">
          <p style={{ marginBottom: 6 }}>
            <strong>About employees using Devello and Devello Montør</strong>
          </p>
          <ul style={{ margin: "0 0 12px", paddingLeft: 20 }}>
            <li>Name, email address, phone number and role in the business</li>
            <li>Hours, materials, notes, photos and status you record on orders</li>
            <li>Jobs in the calendar and notifications you receive</li>
            <li>Forms and documents you fill in, and your signature if the business has stored one</li>
            <li>Who did what and when in the system (activity log)</li>
          </ul>
          <p style={{ marginBottom: 6 }}>
            <strong>About the businesses&apos; customers</strong>
          </p>
          <p>
            If you email a business that uses Devello, for example to ask for a quote, your email may end up in
            Devello: name, email address, phone number, address, what you write and any attachments. Also quotes, orders, documentation
            and invoice data for the job. If you have questions about this, contact the business.
          </p>
          <p style={{ marginBottom: 6 }}>
            <strong>About contact persons at our customers</strong>
          </p>
          <p>Name, email, phone, billing details and what you write to us.</p>
          <p>
            The data comes from you, from the business you work for, or from emails and documents sent to the business.
          </p>
          <p className="muted">
            We do not collect location, contacts, microphone or any other information from your phone beyond what is
            listed here.
          </p>
        </Del>

        <Del tittel="The Devello Montør app">
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>
              <strong>Camera and photos:</strong> used only when you scan a barcode or attach a photo to a note.
            </li>
            <li>
              <strong>Push notifications:</strong> if you allow them, we store a device token so we can notify you about
              calendar changes and other things related to your work.
            </li>
            <li>
              <strong>On your phone:</strong> your sign-in is stored encrypted. Your orders, calendar and entries not yet
              sent are stored locally so the app works offline. Deleting the app removes everything stored on the phone.
            </li>
            <li>No ads, no analytics tools, no cross-app tracking.</li>
          </ul>
        </Del>

        <Del tittel="What the data is used for">
          <p>
            For what the business uses Devello for: receiving requests, writing quotes, planning jobs, recording hours
            and materials, documenting the work and preparing invoices. For our own customers also for the contract,
            billing, support, and running the service securely.
          </p>
          <p>
            When Devello processes data on behalf of a business, the business has the legal basis (for employees
            usually the employment contract and statutory time records, for end customers the contract for the job).
            For data Devello is responsible for, the basis is our contract with the customer and our legitimate
            interest in running a secure service. We keep our invoices because the Bookkeeping Act requires it.
          </p>
        </Del>

        <Del tittel="Email from Microsoft 365">
          <p>
            A business can connect Devello to its Microsoft 365 email. Devello then fetches the emails in the inbox from
            a date the business chooses: sender, subject, text and attachments. They are stored in the business&apos;s
            account so it can handle customer requests. The business can delete emails that are not requests. Devello
            puts reply drafts in the drafts folder but never sends email from the mailbox. A person reviews and presses
            send. The business can disconnect at any time.
          </p>
        </Del>

        <Del tittel="Artificial intelligence">
          <p>
            Devello uses Claude from Anthropic to draft quotes, order descriptions and invoice suggestions. To do this
            we send the relevant request, attachments, entries and past quotes the business uploads to Anthropic. Prices are always calculated by our own
            code from the business&apos;s price list, not by the AI.
          </p>
          <p>
            Under our agreement with Anthropic, the data is not used to train their models. When Devello learns from
            past quotes to get better for each business, we automatically remove known names and contact details, and
            the email addresses, phone numbers and addresses we find in the text, from what we store for this. Devello
            makes no decisions about you that are purely automated.
          </p>
        </Del>

        <Del tittel="Who receives the data">
          <p>
            <strong>The business</strong> you work for or deal with sees the data in its own account. Other businesses
            in Devello do not.
          </p>
          <p style={{ marginBottom: 0 }}>
            <strong>Sub-processors</strong> that help us run the service and may only use the data on our behalf:
          </p>
          <UnderleverandorTabell spraak="en" />
          <p>
            When data is processed in the USA, the transfer is covered by the EU Standard Contractual Clauses or the
            EU–US Data Privacy Framework. You can get a copy by writing to{" "}
            <a href={`mailto:${SELSKAP.epost}`}>{SELSKAP.epost}</a>.
          </p>
          <p>
            <strong>Services the business connects itself</strong>, such as Microsoft 365, its accounting system
            (PowerOffice Go), Boligmappa and wholesalers. Devello sends what is needed there, as the business chooses.
            Those services have their own terms with the business.
          </p>
          <p>We never sell personal data.</p>
        </Del>

        <Del tittel="How long we keep data">
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>
              Data we process for a business is kept for as long as the business is a customer, and the business decides.
              Hours and invoice data are often accounting records, which the business may have to keep for five years
              after the end of the financial year.
            </li>
            <li>
              When a business stops being a customer, we delete its data no later than {LAGRING.etterAvtaleDager} days
              after the contract ends. The business can get a copy first.
            </li>
            <li>Database backups are deleted automatically after {LAGRING.sikkerhetskopiDager} days.</li>
            <li>
              Messages and deletion requests to us are kept for {LAGRING.henvendelserMaaneder} months after they are
              handled, so we can show we did what was asked.
            </li>
            <li>
              Data about contact persons at our customers is deleted no later than {LAGRING.etterAvtaleDager} days after
              the contract ends, except what appears on our invoices.
            </li>
            <li>Our own invoices to customers are kept for five years after the end of the financial year (Norwegian Bookkeeping Act).</li>
          </ul>
        </Del>

        <Del tittel="Security">
          <p>
            Traffic to and from app.devello.no and the app is encrypted (HTTPS). Each business sees only its own data. The app stores your sign-in encrypted on the
            phone. Access to production data on our side is limited to those who need it to run the service.
          </p>
        </Del>

        <Del tittel="Cookies">
          <p>app.devello.no only uses necessary cookies: to keep you signed in and to connect Microsoft 365 and Boligmappa. No analytics and no advertising.</p>
        </Del>

        <Del tittel="Deleting your account">
          <p>
            In Devello Montør: go to <strong>Meg</strong> and tap <strong>Slett kontoen min</strong> (Delete my
            account). Without the app, use <Link href="/slett-konto">app.devello.no/slett-konto</Link>, which explains
            what is deleted and what is kept.
          </p>
        </Del>

        <Del tittel="Your rights">
          <p>
            You can ask for access, correction and deletion, ask us to restrict processing, object to it, and get your
            data in a portable format.
          </p>
          <p>
            If it concerns data a business has entered about you, contact that business. If you contact us, we forward
            the request to the business and help them answer. For data we are responsible for, write to{" "}
            <a href={`mailto:${SELSKAP.epost}`}>{SELSKAP.epost}</a>. We reply within one month. Devello has no data protection officer.
          </p>
          <p>
            If you believe we process data unlawfully, you can complain to the Norwegian Data Protection Authority (
            <a href="https://www.datatilsynet.no/en/" rel="noreferrer">
              datatilsynet.no
            </a>
            ).
          </p>
        </Del>

        <Del tittel="Changes">
          <p style={{ marginBottom: 0 }}>
            If we make significant changes, we update the date at the top and let our customers know.
          </p>
        </Del>
      </div>
    </Ramme>
  );
}
