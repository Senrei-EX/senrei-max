import { FEW_SHOTS } from "./fewshots";
import { FewShot } from "./types";

export class FewShotSelector {
  static select(category?: string, tags: string[] = [], maxExamples = 3): FewShot[] {
    let candidates = FEW_SHOTS;
    if (category) {
      candidates = FEW_SHOTS.filter(fs => fs.category === category);
      if (candidates.length === 0) candidates = FEW_SHOTS;
    }

    const scored = candidates.map(fs => ({
      example: fs,
      score: tags.filter(t => fs.tags.includes(t)).length
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxExamples).map(s => s.example);
  }
}
