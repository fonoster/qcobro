import {
  ChatIcon,
  GraphicEqIcon,
  MailIcon,
  SmartToyIcon,
  SmsIcon,
  type Icon
} from "../components/icons.js";

/** Channel of the agent that reached out — mirrors `agentTypeSchema` in @qcobro/common. */
export type Channel = "VOICE_AI" | "VOICE_PRERECORDED" | "SMS" | "EMAIL" | "WHATSAPP";

/**
 * Single source of truth for channel icons. A gestión's icon must match the channel of the
 * agent that reached out, so Gestiones, Agentes and Campañas share this map — one
 * distinct icon per channel (SMS and WhatsApp must not collide).
 */
const CHANNEL_ICON: Record<Channel, Icon> = {
  VOICE_AI: SmartToyIcon,
  VOICE_PRERECORDED: GraphicEqIcon,
  SMS: SmsIcon,
  EMAIL: MailIcon,
  WHATSAPP: ChatIcon
};

export function channelIcon(channel: string): Icon {
  return CHANNEL_ICON[channel as Channel] ?? SmsIcon;
}

/** Each channel's accent. Only for the create tiles and a selected channel; lists and
 * tables stay neutral. */
export const CHANNEL_ACCENT: Record<Channel, string> = {
  VOICE_AI: "bg-accent-violet text-accent-violet-fg",
  VOICE_PRERECORDED: "bg-accent-plum text-accent-plum-fg",
  SMS: "bg-accent-rust text-accent-rust-fg",
  EMAIL: "bg-accent-blue text-accent-blue-fg",
  WHATSAPP: "bg-accent-teal text-accent-teal-fg"
};
