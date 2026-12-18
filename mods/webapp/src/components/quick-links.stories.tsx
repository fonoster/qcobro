import type { Meta, StoryObj } from "@storybook/react";
import { MemoryRouter } from "react-router-dom";
import { CHANNEL_ACCENT, channelIcon, type Channel } from "../lib/channelIcon.js";
import { CampaignIcon, CallLogIcon, SmartToyIcon, UploadFileIcon } from "./icons.js";
import { QuickLinks } from "./quick-links.js";

const meta: Meta<typeof QuickLinks> = {
  title: "Components/QuickLinks",
  component: QuickLinks,
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    )
  ]
};

export default meta;

/** The Panel's links to other pages. */
export const Panel: StoryObj<typeof QuickLinks> = {
  args: {
    id: "panel-links",
    title: "Accesos rápidos",
    links: [
      {
        to: "/campaigns",
        label: "Nueva campaña",
        icon: CampaignIcon,
        accentClassName: "bg-accent-violet text-accent-violet-fg"
      },
      {
        to: "/portfolios",
        label: "Importar CSV",
        icon: UploadFileIcon,
        accentClassName: "bg-accent-teal text-accent-teal-fg"
      },
      {
        to: "/agent-templates",
        label: "Nuevo agente",
        icon: SmartToyIcon,
        accentClassName: "bg-accent-plum text-accent-plum-fg"
      },
      {
        to: "/gestiones",
        label: "Gestiones",
        icon: CallLogIcon,
        accentClassName: "bg-accent-blue text-accent-blue-fg"
      }
    ]
  }
};

const CHANNELS: [Channel, string][] = [
  ["VOICE_AI", "Voz IA"],
  ["VOICE_PRERECORDED", "Voz pregrabada"],
  ["SMS", "SMS"],
  ["WHATSAPP", "WhatsApp"],
  ["EMAIL", "Correo"]
];

/** Agentes IA: one button per channel. */
export const CreateAgent: StoryObj<typeof QuickLinks> = {
  args: {
    id: "create-agent",
    title: "Crear un agente",
    links: CHANNELS.map(([channel, label]) => ({
      label,
      icon: channelIcon(channel),
      accentClassName: CHANNEL_ACCENT[channel],
      onClick: () => undefined
    }))
  }
};
