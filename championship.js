// Stage times already include recovery penalties. Service is charged separately.
export function createChampionship(stageCount) {
  const results = [];
  let damage = 0;
  return {
    results,
    get complete() {
      return results.length === stageCount;
    },
    get damage() {
      return damage;
    },
    get total() {
      return results.reduce((sum, r) => sum + r.elapsed + r.service, 0);
    },
    get repairCost() {
      return damage ? Math.ceil(damage * 20) : 0;
    },
    finish(stage, elapsed, penalties, remainingDamage) {
      if (stage !== results.length || this.complete)
        throw Error("Unexpected championship stage");
      results.push({ stage, elapsed, penalties, service: 0 });
      damage = remainingDamage;
    },
    repair() {
      if (!results.length || this.complete || !damage) return;
      results.at(-1).service = this.repairCost;
      damage = 0;
    },
  };
}
