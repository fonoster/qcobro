import type { Meta, StoryObj } from "@storybook/react";
import { RemoveAccountDialog } from "./RemoveAccountDialog.js";

const meta: Meta<typeof RemoveAccountDialog> = {
  title: "Portfolios/RemoveAccountDialog",
  component: RemoveAccountDialog,
  parameters: { layout: "fullscreen" },
  args: {
    account: {
      externalId: "LN-78452",
      fullName: "María González",
      missedInstallments: 3,
      termsAmount: 4200
    },
    portfolioName: "Fintech S.A.",
    money: (value) => `RD$${value.toLocaleString("en-US")}`,
    currency: "RD$",
    timeZone: "America/Santo_Domingo",
    onClose: () => {},
    onRemove: () => {}
  }
};

export default meta;
type Story = StoryObj<typeof RemoveAccountDialog>;

/** No reason chosen: the button is disabled. Pick Al día to see the payment fields prefilled. */
export const Default: Story = {};

/** Pick Al día and submit: nothing is prefilled, so each field shows its error. */
export const WithoutTerms: Story = {
  args: { account: { ...meta.args!.account!, missedInstallments: 0, termsAmount: 0 } }
};

/** Pick Al día: the workspace's timezone hasn't loaded, so the payment can't be dated yet. */
export const TimezoneLoading: Story = { args: { timeZone: undefined } };

export const Removing: Story = { args: { isPending: true } };

export const RemoveFailed: Story = {
  args: { error: "No se pudo quitar la cuenta. Intenta de nuevo." }
};
