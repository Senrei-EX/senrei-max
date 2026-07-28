import { PromptTemplate, PromptVersion } from "./types";
import { PromptModules } from "./modules";
import { FEW_SHOTS } from "./fewshots";

export class PromptRegistry {
  private static templates: Map<PromptVersion, PromptTemplate> = new Map();

  static register(template: PromptTemplate) {
    this.templates.set(template.version, template);
  }

  static get(version: PromptVersion = "v2"): PromptTemplate {
    return this.templates.get(version) ?? this.templates.get("v2") ?? this.templates.get("v1")!;
  }

  static listVersions(): PromptVersion[] {
    return Array.from(this.templates.keys());
  }
}

// Register default templates (v1, v2, v2.1)
PromptRegistry.register({
  version: "v1",
  system: `${PromptModules.ROLE}\n${PromptModules.CATEGORIES}\n${PromptModules.PAYMENT_METHODS}\n${PromptModules.TABUNGAN_RULES}\n${PromptModules.DESCRIPTION_FORMAT}`,
  fewShots: [],
  maxTokens: 2000,
  temperature: 0.1,
});

PromptRegistry.register({
  version: "v2",
  system: `${PromptModules.ROLE}\n${PromptModules.CATEGORIES}\n${PromptModules.PAYMENT_METHODS}\n${PromptModules.TABUNGAN_RULES}\n${PromptModules.CC_PAYMENT_RULES}\n${PromptModules.INSTALLMENT_RULES}\n${PromptModules.DESCRIPTION_FORMAT}\n${PromptModules.AI_DETAILS_SCHEMA}`,
  fewShots: FEW_SHOTS,
  maxTokens: 3000,
  temperature: 0.1,
});

PromptRegistry.register({
  version: "v2.1",
  system: `${PromptModules.ROLE}\n${PromptModules.CATEGORIES}\n${PromptModules.PAYMENT_METHODS}\n${PromptModules.TABUNGAN_RULES}\n${PromptModules.CC_PAYMENT_RULES}\n${PromptModules.INSTALLMENT_RULES}\n${PromptModules.DESCRIPTION_FORMAT}\n${PromptModules.AI_DETAILS_SCHEMA}`,
  fewShots: FEW_SHOTS,
  maxTokens: 3000,
  temperature: 0.0,
});
