import type { SystemOneRequest } from "./systemone";
import { MODEL } from "./systemone";

export type Example = {
  id: string;
  title: string;
  request: SystemOneRequest;
};

export const EXAMPLES: Example[] = [
  {
    id: "invoice",
    title: "Invoice triage",
    request: {
      model: MODEL,
      state: {
        invoice: { vendor: "Acme", total: 1250.0, currency: "USD", status: "overdue" },
      },
      questions: {
        status: {
          type: "choice",
          instructions: "What is the invoice status?",
          criteria: { paid: "Invoice is paid.", overdue: "Invoice is past due.", draft: "Not sent." },
        },
        large: { type: "noul", instructions: "Is the total above 1000 USD?" },
      },
    },
  },
  {
    id: "support",
    title: "Support routing",
    request: {
      model: MODEL,
      state: "Our checkout started returning errors and orders are blocked.",
      questions: {
        department: {
          type: "choice",
          instructions: "Which team should handle the message?",
          criteria: { billing: "Payments or invoices", technical: "Bugs or outages" },
        },
        urgency: { type: "score", criteria: ["Can wait", "This week", "Today"] },
        outage: { type: "noul", instructions: "Is a service down?" },
      },
    },
  },
  {
    id: "account",
    title: "Duplicate charge",
    request: {
      model: MODEL,
      state: { message: "I was charged twice for order #4411, please fix it", customer: { tenure_months: 14, plan: "pro" } },
      questions: {
        intent: {
          type: "choice",
          instructions: "What does the customer want?",
          criteria: { refund: "Money back for a charge", shipping: "Where is my order", other: "Anything else" },
        },
        angry: { type: "noul", instructions: "Is the customer upset?" },
        urgency: { type: "score", criteria: ["low", "medium", "high", "critical"] },
      },
    },
  },
];
