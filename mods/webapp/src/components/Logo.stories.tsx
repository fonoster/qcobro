import type { Meta, StoryObj } from "@storybook/react";
import { LogoMark } from "./Logo.js";

const meta: Meta<typeof LogoMark> = {
  title: "Brand/Logo",
  component: LogoMark
};

export default meta;

// Follows the theme (dark ink in light, near-white in dark): flip the Theme toolbar to check both.
export const Default: StoryObj<typeof LogoMark> = {};

/** The size above the sign-in card. */
export const SignIn: StoryObj<typeof LogoMark> = { args: { className: "h-11 w-11" } };
