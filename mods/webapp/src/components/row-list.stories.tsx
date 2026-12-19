import type { Meta, StoryObj } from "@storybook/react";
import { MemoryRouter } from "react-router-dom";
import { CollapsibleText } from "./collapsible-text.js";
import { FolderOpenIcon, HandshakeIcon, SmartToyIcon } from "./icons.js";
import { DetailSection, RowList } from "./row-list.js";

const meta = {
  title: "Components/RowList",
  component: RowList,
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    )
  ],
  tags: ["autodocs"]
} satisfies Meta<typeof RowList>;

export default meta;

export const Links: StoryObj = {
  render: () => (
    <DetailSection title="Agente y carteras">
      <RowList
        rows={[
          {
            key: "agent",
            icon: <SmartToyIcon />,
            title: "Carla · Cobranza cordial",
            detail: "Agente de Voz IA",
            to: "/agent-templates/1"
          },
          {
            key: "portfolio",
            icon: <FolderOpenIcon />,
            title: "Cartera Norte",
            detail: "Cartera",
            to: "/portfolios/1"
          }
        ]}
      />
    </DetailSection>
  )
};

export const Static: StoryObj = {
  render: () => (
    <RowList
      rows={[
        {
          key: "promise",
          icon: <HandshakeIcon />,
          title: "Promesa de pago",
          detail: "Espera hasta la fecha prometida (7 días por defecto)."
        },
        { key: "9", icon: "9", title: "Darse de baja", detail: "«Para no recibir más llamadas…»" }
      ]}
    />
  )
};

export const LongPrompt: StoryObj = {
  render: () => (
    <DetailSection title="Instrucciones" aside="Actualizado hace 3 días">
      <CollapsibleText>
        {Array.from({ length: 24 }, (_, i) => `- Regla ${i + 1}`).join("\n")}
      </CollapsibleText>
    </DetailSection>
  )
};
