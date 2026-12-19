import type { Meta, StoryObj } from "@storybook/react";
import { LeadSplit, MessageBubble, SummaryCard } from "./summary-card.js";
import { WeekSchedule } from "./campaigns/WeekSchedule.js";

const meta = {
  title: "Components/SummaryCard",
  component: SummaryCard,
  parameters: { layout: "padded" },
  tags: ["autodocs"]
} satisfies Meta<typeof SummaryCard>;

export default meta;

export const Campaign: StoryObj = {
  render: () => (
    <SummaryCard
      facts={[
        { label: "Intentos por cuenta", value: 5, mono: true },
        { label: "Intentos por día", value: 1, mono: true },
        { label: "Inicio", value: "01/07/2026", mono: true },
        { label: "Fin", value: "Sin fecha" }
      ]}
    >
      <LeadSplit
        lead={
          <>
            <span className="text-xs text-fg-subtle">Próxima ejecución</span>
            <span className="font-mono text-2xl leading-tight text-fg">Mañana, 09:00</span>
            <span className="text-xs text-fg-subtle">Hora de Santo Domingo</span>
          </>
        }
      >
        <WeekSchedule days={[1, 2, 3, 4, 5]} startTime="09:00" endTime="18:00" />
      </LeadSplit>
    </SummaryCard>
  )
};

export const Message: StoryObj = {
  render: () => (
    <SummaryCard facts={[{ label: "Evitar caracteres que encarecen el envío", value: "No" }]}>
      <div className="p-5">
        <MessageBubble label="Mensaje" aside="Actualizado hace 3 días">
          {"Hola {{firstName}}, le recordamos su saldo pendiente de {{outstandingBalance}}."}
        </MessageBubble>
      </div>
    </SummaryCard>
  )
};
