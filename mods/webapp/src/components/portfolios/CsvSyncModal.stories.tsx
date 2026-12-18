import type { Meta, StoryObj } from "@storybook/react";
import { parseCsv, type PortfolioSyncResult } from "@qcobro/common";
import { CsvSyncDialog } from "./CsvSyncModal.js";

const ROWS = Array.from(
  { length: 300 },
  (_, i) => `PR-${String(100 + i).padStart(6, "0")},,Cliente ${i + 1},8500,,+18095550123`
).join("\n");
const csv = parseCsv(
  `loan_id,status,full_name,outstanding_balance,outstanding_principal,phone_number\n${ROWS}\n`
);

const left = { CAUGHT_UP: 3, PAID_OFF: 1, WRITTEN_OFF: 0, OTHER: 0, UNKNOWN: 12 };

const review: PortfolioSyncResult = {
  dryRun: true,
  accounts: {
    created: 4,
    updated: 288,
    returned: 2,
    corrected: 0,
    unchanged: 17,
    notFound: 0,
    left,
    notListed: 12,
    inPortfolio: 297,
    cleared: {}
  },
  recentPayments: {
    created: 0,
    updated: 0,
    voided: 0,
    unchanged: 0,
    ignored: { UNKNOWN_ACCOUNT: 0, OUTSIDE_STAY: 0, TOO_OLD: 0, VOIDED: 0 }
  },
  rejected: [
    {
      list: "accounts",
      index: 41,
      externalId: "PR-000207",
      errors: [
        {
          field: "outstandingBalance",
          code: "INVALID_VALUE",
          message: "outstandingBalance must be a number, 0 or more"
        }
      ]
    },
    {
      list: "accounts",
      index: 85,
      externalId: "PR-000251",
      errors: [{ field: "fullName", code: "REQUIRED", message: "fullName is required" }]
    }
  ],
  warnings: [
    {
      code: "VALUE_DROPPED",
      message: "values that were not usable were stored empty",
      count: 1,
      entries: [{ list: "accounts", index: 16, externalId: "PR-000116", field: "phone" }]
    }
  ]
};

const meta: Meta<typeof CsvSyncDialog> = {
  title: "Portfolios/CsvSyncDialog",
  component: CsvSyncDialog,
  parameters: { layout: "fullscreen" },
  args: {
    portfolioName: "Cartera Norte",
    step: "file",
    fileName: "",
    csv: null,
    missing: null,
    review: null,
    result: null,
    callError: null,
    pending: false,
    onFile: () => {},
    onMissingChange: () => {},
    onReview: () => {},
    onBack: () => {},
    onImport: () => {},
    onClose: () => {},
    onDone: () => {}
  }
};

export default meta;
type Story = StoryObj<typeof CsvSyncDialog>;

/** No file yet. */
export const Empty: Story = {};

/** Step 1: a file is read, but no option is chosen, so Revisar stays disabled. */
export const FileReady: Story = { args: { fileName: "cuentas-dic.csv", csv } };

/** Step 1: an option is chosen; Revisar is enabled. */
export const OptionChosen: Story = {
  args: { fileName: "cuentas-dic.csv", csv, missing: "REMOVE" }
};

/** Step 1 while the dry run runs. */
export const Reviewing: Story = {
  args: { fileName: "cuentas-dic.csv", csv, missing: "REMOVE", pending: true }
};

/** Step 4: file errors found in the browser; nothing is sent. */
export const FileError: Story = {
  args: {
    fileName: "cuentas-dic.csv",
    csv: {
      accounts: [],
      rows: [],
      columns: {},
      errors: [
        { code: "UNKNOWN_COLUMN", column: "phone" },
        { code: "NOT_INTEGER", row: 12, column: "days_past_due", value: "15.5" }
      ]
    }
  }
};

/** Step 2: what the import will change, with rejected rows and a warning. */
export const Review: Story = {
  args: { step: "review", fileName: "cuentas-dic.csv", csv, missing: "REMOVE", review }
};

/** Step 2 when more than half of the portfolio would leave: the omission line comes first. */
export const ReviewLargeRemoval: Story = {
  args: {
    step: "review",
    fileName: "cuentas-dic.csv",
    csv,
    missing: "REMOVE",
    review: {
      ...review,
      accounts: {
        ...review.accounts,
        created: 0,
        updated: 2,
        returned: 0,
        unchanged: 115,
        left: { CAUGHT_UP: 0, PAID_OFF: 0, WRITTEN_OFF: 0, OTHER: 0, UNKNOWN: 180 },
        notListed: 180,
        inPortfolio: 117
      },
      rejected: [],
      warnings: [
        {
          code: "LARGE_REMOVAL",
          message: "more than half of the accounts in the portfolio left as UNKNOWN",
          count: 180,
          entries: []
        }
      ]
    }
  }
};

/** Step 2 while the import runs. */
export const Importing: Story = {
  args: { ...Review.args, pending: true }
};

/** Step 5: the call failed; Importar is disabled. */
export const CallFailed: Story = {
  args: {
    step: "review",
    fileName: "cuentas-dic.csv",
    csv,
    missing: "REMOVE",
    callError:
      "Ninguna cuenta del archivo está en la cartera: con “Salen de la cartera” saldrían todas. Envíalas con su estado."
  }
};

/** Step 3: the import is done. */
export const Done: Story = {
  args: {
    step: "done",
    fileName: "cuentas-dic.csv",
    missing: "REMOVE",
    result: { ...review, dryRun: false }
  }
};
