import type { Meta, StoryObj } from "@storybook/react";
import { EditContactDrawer } from "./EditContactDrawer.js";

const meta: Meta<typeof EditContactDrawer> = {
  title: "Portfolios/EditContactDrawer",
  component: EditContactDrawer,
  parameters: { layout: "fullscreen" },
  args: {
    account: {
      portfolioId: "p1",
      externalId: "LN-78452",
      fullName: "María González",
      phone: "+18093012345",
      email: "maria.gonzalez@email.com",
      outstandingBalance: 42700,
      daysPastDue: 45
    },
    money: (value) => `RD$${value.toLocaleString("en-US")}`,
    onClose: () => {},
    onSave: () => {}
  }
};

export default meta;
type Story = StoryObj<typeof EditContactDrawer>;

/** Type an invalid phone and save to see the error under its field. */
export const Default: Story = {};

/** No phone or email on file: the placeholders show the expected format. */
export const WithoutContact: Story = {
  args: { account: { ...meta.args!.account!, phone: null, email: null } }
};

export const Saving: Story = { args: { isPending: true } };

export const SaveFailed: Story = {
  args: { error: "No se pudieron guardar los cambios. Intenta de nuevo." }
};
