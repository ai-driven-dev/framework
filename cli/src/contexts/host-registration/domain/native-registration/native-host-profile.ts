import type {
  NativeRegistrationAnswers,
  NativeRegistrationSection,
} from "../../contract/native-registration-spec.js";
import { MarketplaceRegistration } from "./marketplace-registration.js";
import { NativeActivation } from "./native-activation.js";

export type AssembledNativeRegistration = Omit<NativeRegistrationAnswers, "nativeActivation"> & {
  nativeActivation(): NativeActivation | undefined;
  supportsUserScopeActivation(): boolean;
  machineLocalFiles(): readonly string[];
};

interface ContentProfile {
  supportsUserScopeActivation(): boolean;
  plugins(): object | null;
}

/** The content profile knows nothing of the tool's plugin CLI, so answers depending on it are given here. */
export function withNativeRegistration<P extends ContentProfile>(
  profile: P,
  section: NativeRegistrationSection
): P & AssembledNativeRegistration {
  const activation = section.activation && new NativeActivation(section.activation);
  const marketplace = section.marketplace
    ? new MarketplaceRegistration(section.marketplace, activation ?? null)
    : null;
  return {
    ...profile,
    nativeActivation: () => activation,
    pluginServer: () => section.pluginServer,
    marketplaceRegistration: () => marketplace,
    hostRefInUse: (enabled: boolean) => activation?.takesRefForInUse(enabled) ?? true,
    pluginEnablementIsMachineGlobal: () => activation?.scopesEnablement() !== true,
    supportsUserScopeActivation: () =>
      profile.supportsUserScopeActivation() ||
      ((activation !== undefined || section.pluginServer !== undefined) &&
        profile.plugins() !== null),
    machineLocalFiles: () => marketplace?.machineLocalFiles() ?? [],
  };
}
