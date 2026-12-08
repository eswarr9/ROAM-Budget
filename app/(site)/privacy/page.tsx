import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy", description: "What ROAM Budget stores, where, and how to remove it." };

const SECTIONS: [string, string[]][] = [
  ["In demo mode", [
    "Trips, expenses and bookings are saved in your browser's local storage. They are not sent to us.",
    "CSV statements are read inside your browser and are not uploaded.",
    "Clearing this site's data in your browser removes everything. Settings also has a reset button and a download.",
  ]],
  ["With an account", [
    "If this site offers accounts and you create one, your email address and trip data are stored in its Supabase database. Database rules limit each account to its own rows.",
    "Cookies keep you signed in. They are not used for advertising.",
  ]],
  ["If you connect Gmail", [
    "The connection is read only. When you press Find receipts, the server searches for up to 25 messages that look like receipts in the months around your trip and sends their text to your browser.",
    "Email text is not stored. Only the transactions you approve are saved: merchant, date, amount and a message identifier.",
    "Your Gmail access token is encrypted and kept on the server. Disconnecting in Settings revokes and deletes it.",
  ]],
  ["If you connect a bank", [
    "You sign in on a page run by Plaid, so this site never sees your bank password.",
    "Transactions are fetched when you ask for them, and only the ones you approve are saved. The access token is handled like the Gmail one.",
  ]],
  ["What is not here", [
    "The app includes no analytics, advertising or tracking scripts, and it does not sell data. The company hosting the site may keep ordinary server logs.",
  ]],
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">Privacy</h1>
      <p className="mt-5 max-w-2xl text-xl text-muted-foreground">
        What the app stores, where it goes, and how to remove it.
      </p>
      <div className="mt-12 divide-y border-y">
        {SECTIONS.map(([title, paragraphs]) => (
          <section key={title} className="grid gap-3 py-8 lg:grid-cols-[18rem_1fr] lg:gap-10">
            <h2 className="text-xl font-semibold">{title}</h2>
            <div className="max-w-prose space-y-3">
              {paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-8 max-w-prose text-muted-foreground">
        This page describes how the software behaves. Anyone running a public copy should add their own contact details and the legal terms that apply to them.
      </p>
    </div>
  );
}
