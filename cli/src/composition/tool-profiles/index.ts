import {
  type AssembledNativeRegistration,
  withNativeRegistration,
} from "../../contexts/host-registration/domain/native-registration/native-host-profile.js";
import type { ProfileBrand } from "../../contexts/tools/domain/profile/define-tool.js";
import type { AiTool, IdeToolConfig } from "../../contexts/tools/domain/profile.js";
import { antigravity } from "./antigravity.js";
import { claude, claudeNativeRegistration } from "./claude.js";
import { codex, codexNativeRegistration } from "./codex.js";
import { copilot, copilotNativeRegistration } from "./copilot.js";
import { cursor } from "./cursor.js";
import { kilo } from "./kilo.js";
import { kimi, kimiNativeRegistration } from "./kimi.js";
import { kiro } from "./kiro.js";
import { opencode } from "./opencode.js";
import { vscode } from "./vscode.js";

export type RegisteredAiProfile = AiTool & AssembledNativeRegistration & ProfileBrand;
export type RegisteredProfile = RegisteredAiProfile | (IdeToolConfig & ProfileBrand);

/** The canonical order: messages that list tools name them in it and a manifest's tools are walked in it; a new tool adds its line here. */
export const REGISTERED_PROFILES = [
  withNativeRegistration(claude, claudeNativeRegistration),
  withNativeRegistration(cursor, {}),
  withNativeRegistration(copilot, copilotNativeRegistration),
  withNativeRegistration(opencode, {}),
  withNativeRegistration(kilo, {}),
  withNativeRegistration(codex, codexNativeRegistration),
  withNativeRegistration(antigravity, {}),
  withNativeRegistration(kiro, {}),
  withNativeRegistration(kimi, kimiNativeRegistration),
  vscode,
] as const;
