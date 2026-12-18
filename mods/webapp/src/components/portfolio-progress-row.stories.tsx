import type { Meta, StoryObj } from "@storybook/react";
import { PortfolioProgressRow } from "./portfolio-progress-row.js";

const meta = {
  title: "Components/PortfolioProgressRow",
  component: PortfolioProgressRow,
  parameters: { layout: "padded" },
  tags: ["autodocs"]
} satisfies Meta<typeof PortfolioProgressRow>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Collected in the period, with and without gestión, over the average principal. */
export const WithPrincipal: Story = {
  args: {
    name: "Cartera Norte",
    figures: { rate: "4.27%", fraction: 0.0427, collected: "RD$182,400" }
  },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};

/** Some active accounts have no principal: "—", the amount, and the reason instead of a bar. */
export const MissingPrincipal: Story = {
  args: {
    name: "Cartera Sur",
    figures: {
      rate: null,
      fraction: 0,
      collected: "RD$96,000",
      note: "Falta el capital pendiente de 12 cuentas activas"
    }
  },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};

/** A period before the first daily total. */
export const NoPrincipalData: Story = {
  args: {
    name: "Cartera Sur",
    figures: {
      rate: null,
      fraction: 0,
      collected: "RD$0",
      note: "Sin datos de capital pendiente en el período"
    }
  },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};

/** Principal, and nothing collected yet. */
export const NothingCollected: Story = {
  args: {
    name: "Cartera Este",
    figures: { rate: "0.00%", fraction: 0, collected: "RD$0" }
  },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};

/** Some days of the period have no known total. */
export const PartialDays: Story = {
  args: {
    name: "Cartera Oeste",
    figures: {
      rate: "6.10%",
      fraction: 0.061,
      collected: "RD$48,800",
      note: "Calculado con 28 de 31 días"
    }
  },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};

/** Above the average principal: the number passes 100%, the bar stops full. */
export const AboveOneHundred: Story = {
  args: {
    name: "Cartera Centro",
    figures: { rate: "250.00%", fraction: 2.5, collected: "RD$2,500" }
  },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};

/** While the figures load, only the name. */
export const Loading: Story = {
  args: { name: "Cartera Norte" },
  render: (args) => <PortfolioProgressRow {...args} className="w-[960px]" />
};
