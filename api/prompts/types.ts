import { z } from "zod";

export type PromptVersion = "v1" | "v2" | "v2.1";

export interface FewShot {
  input: string;
  output: any;
  category: "kebutuhan" | "keinginan" | "tabungan";
  tags: string[];
}

export interface PromptTemplate {
  version: PromptVersion;
  system: string;
  fewShots: FewShot[];
  maxTokens: number;
  temperature: number;
}
