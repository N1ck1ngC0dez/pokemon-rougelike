const PokemonCore = require("./pokemon-core.js");

const {
  allPokemon,
  deepClone,
  createPokemonFromBase,
  typeEffectiveness,
  ballMultiplier,
  catchChance,
  computeDamage,
  evolve,
  applyExp
} = PokemonCore;

describe("allPokemon data", () => {
  test("exposes the expected starters and the legendary", () => {
    expect(Object.keys(allPokemon)).toEqual(
      expect.arrayContaining(["Bulbasaur", "Charmander", "Squirtle", "Mewtwo"])
    );
  });

  test("every species has name, type, hp and at least one move", () => {
    Object.values(allPokemon).forEach((mon) => {
      expect(typeof mon.name).toBe("string");
      expect(typeof mon.type).toBe("string");
      expect(mon.hp).toBeGreaterThan(0);
      expect(Array.isArray(mon.moves)).toBe(true);
      expect(mon.moves.length).toBeGreaterThan(0);
      mon.moves.forEach((mv) => {
        expect(typeof mv.name).toBe("string");
        expect(typeof mv.power).toBe("number");
        expect(typeof mv.type).toBe("string");
      });
    });
  });

  test("Mewtwo is a legendary without an evolution", () => {
    expect(allPokemon.Mewtwo.evolvesTo).toBeUndefined();
    expect(allPokemon.Mewtwo.hp).toBe(120);
  });
});

describe("deepClone", () => {
  test("returns a structurally equal but independent copy", () => {
    const src = { a: 1, nested: { b: [1, 2, 3] } };
    const copy = deepClone(src);
    expect(copy).toEqual(src);
    expect(copy).not.toBe(src);
    expect(copy.nested).not.toBe(src.nested);
  });

  test("mutating the clone does not affect the source", () => {
    const src = { hp: 45, moves: [{ power: 10 }] };
    const copy = deepClone(src);
    copy.hp = 1;
    copy.moves[0].power = 999;
    expect(src.hp).toBe(45);
    expect(src.moves[0].power).toBe(10);
  });
});

describe("createPokemonFromBase", () => {
  test("builds a battle-ready instance from a base species", () => {
    const mon = createPokemonFromBase(allPokemon.Charmander);
    expect(mon).toMatchObject({
      name: "Charmander",
      type: "Fire",
      maxHp: 39,
      hp: 39,
      level: 1,
      exp: 0,
      expToNext: 3
    });
    expect(mon.moves).toEqual(allPokemon.Charmander.moves);
    expect(mon.evolvesTo).not.toBeNull();
  });

  test("does not share references with the base data", () => {
    const mon = createPokemonFromBase(allPokemon.Bulbasaur);
    mon.moves[0].power = 12345;
    expect(allPokemon.Bulbasaur.moves[0].power).toBe(10);
  });

  test("sets evolvesTo to null for species without evolutions", () => {
    const mon = createPokemonFromBase(allPokemon.Mewtwo);
    expect(mon.evolvesTo).toBeNull();
  });
});

describe("typeEffectiveness", () => {
  test.each([
    ["Fire", "Grass", 2],
    ["Grass", "Water", 2],
    ["Water", "Fire", 2]
  ])("%s vs %s is super effective (x%d)", (moveType, targetType, expected) => {
    expect(typeEffectiveness(moveType, targetType)).toBe(expected);
  });

  test.each([
    ["Normal", "Normal"],
    ["Fire", "Water"],
    ["Water", "Grass"],
    ["Electric", "Flying"]
  ])("%s vs %s is neutral (x1)", (moveType, targetType) => {
    expect(typeEffectiveness(moveType, targetType)).toBe(1);
  });
});

describe("ballMultiplier", () => {
  test("returns the correct multiplier per ball type", () => {
    expect(ballMultiplier("pokeball")).toBe(1);
    expect(ballMultiplier("greatball")).toBe(1.5);
    expect(ballMultiplier("ultraball")).toBe(2);
  });

  test("defaults to 1 for unknown ball types", () => {
    expect(ballMultiplier("masterball")).toBe(1);
    expect(ballMultiplier(undefined)).toBe(1);
  });
});

describe("catchChance", () => {
  test("is 0 when the enemy is at full HP", () => {
    const enemy = { name: "Pidgey", hp: 35, maxHp: 35 };
    expect(catchChance(enemy, "pokeball")).toBe(0);
  });

  test("increases as enemy HP drops", () => {
    const full = { name: "Pidgey", hp: 35, maxHp: 35 };
    const half = { name: "Pidgey", hp: 17.5, maxHp: 35 };
    const low = { name: "Pidgey", hp: 1, maxHp: 35 };
    expect(catchChance(half, "pokeball")).toBeGreaterThan(catchChance(full, "pokeball"));
    expect(catchChance(low, "pokeball")).toBeGreaterThan(catchChance(half, "pokeball"));
  });

  test("caps at 0.5 for a nearly-fainted normal enemy with a poke ball", () => {
    const enemy = { name: "Rattata", hp: 0, maxHp: 30 };
    expect(catchChance(enemy, "pokeball")).toBeCloseTo(0.5, 5);
  });

  test("better balls yield a proportionally higher chance", () => {
    const enemy = { name: "Rattata", hp: 15, maxHp: 30 };
    const base = catchChance(enemy, "pokeball");
    expect(catchChance(enemy, "greatball")).toBeCloseTo(base * 1.5, 5);
    expect(catchChance(enemy, "ultraball")).toBeCloseTo(base * 2, 5);
  });

  test("Mewtwo is much harder to catch (x0.25 penalty)", () => {
    const mewtwo = { name: "Mewtwo", hp: 60, maxHp: 120 };
    const normal = { name: "Pidgey", hp: 17.5, maxHp: 35 };
    // both at 50% HP -> Mewtwo should be a quarter of the normal chance
    expect(catchChance(mewtwo, "pokeball")).toBeCloseTo(catchChance(normal, "pokeball") * 0.25, 5);
  });
});

describe("computeDamage", () => {
  test("scales base power by type effectiveness", () => {
    expect(computeDamage({ power: 15, type: "Fire" }, "Grass")).toBe(30);
    expect(computeDamage({ power: 15, type: "Fire" }, "Water")).toBe(15);
  });

  test("floors fractional damage", () => {
    expect(computeDamage({ power: 7, type: "Normal" }, "Normal")).toBe(7);
  });

  test("never deals less than 1 damage", () => {
    expect(computeDamage({ power: 0, type: "Normal" }, "Normal")).toBe(1);
  });
});

describe("evolve", () => {
  test("does not evolve below the required level", () => {
    const mon = createPokemonFromBase(allPokemon.Bulbasaur);
    mon.level = 15;
    const events = evolve(mon);
    expect(events).toEqual([]);
    expect(mon.name).toBe("Bulbasaur");
  });

  test("evolves once when the level threshold is met", () => {
    const mon = createPokemonFromBase(allPokemon.Bulbasaur);
    mon.level = 16;
    const events = evolve(mon);
    expect(events).toEqual([{ from: "Bulbasaur", to: "Ivysaur" }]);
    expect(mon.name).toBe("Ivysaur");
    expect(mon.maxHp).toBe(60);
    expect(mon.hp).toBe(60);
    expect(mon.exp).toBe(0);
    expect(mon.evolvesTo.name).toBe("Venusaur");
  });

  test("chains multiple evolutions when level is high enough", () => {
    const mon = createPokemonFromBase(allPokemon.Bulbasaur);
    mon.level = 40;
    const events = evolve(mon);
    expect(events).toEqual([
      { from: "Bulbasaur", to: "Ivysaur" },
      { from: "Ivysaur", to: "Venusaur" }
    ]);
    expect(mon.name).toBe("Venusaur");
    expect(mon.evolvesTo).toBeNull();
  });

  test("is a no-op for a species with no evolution", () => {
    const mon = createPokemonFromBase(allPokemon.Mewtwo);
    mon.level = 99;
    expect(evolve(mon)).toEqual([]);
    expect(mon.name).toBe("Mewtwo");
  });
});

describe("applyExp", () => {
  test("adds exp without leveling when below threshold", () => {
    const mon = createPokemonFromBase(allPokemon.Pikachu); // expToNext = 3
    const events = applyExp(mon, 2);
    expect(events).toEqual([{ type: "exp", name: "Pikachu", amount: 2 }]);
    expect(mon.level).toBe(1);
    expect(mon.exp).toBe(2);
  });

  test("levels up and boosts stats when threshold is reached", () => {
    const mon = createPokemonFromBase(allPokemon.Pikachu);
    const startHp = mon.maxHp;
    const startPowers = mon.moves.map((m) => m.power);
    const events = applyExp(mon, 3);
    expect(mon.level).toBe(2);
    expect(mon.maxHp).toBe(startHp + 5);
    expect(mon.hp).toBe(mon.maxHp);
    expect(mon.moves.map((m) => m.power)).toEqual(startPowers.map((p) => p + 2));
    expect(mon.exp).toBe(0);
    expect(events).toEqual([
      { type: "exp", name: "Pikachu", amount: 3 },
      { type: "levelup", name: "Pikachu", level: 2 }
    ]);
  });

  test("handles multiple level-ups from a single large exp gain", () => {
    const mon = createPokemonFromBase(allPokemon.Rattata); // expToNext = 3
    const events = applyExp(mon, 9);
    const levelUps = events.filter((e) => e.type === "levelup");
    expect(levelUps.length).toBe(3);
    expect(mon.level).toBe(4);
    expect(mon.exp).toBe(0);
  });

  test("emits an evolve event when a level-up crosses the evolution threshold", () => {
    const mon = createPokemonFromBase(allPokemon.Bulbasaur);
    mon.level = 15; // one level-up away from evolving at 16
    const events = applyExp(mon, mon.expToNext);
    expect(events).toEqual([
      { type: "exp", name: "Bulbasaur", amount: 3 },
      { type: "levelup", name: "Bulbasaur", level: 16 },
      { type: "evolve", from: "Bulbasaur", to: "Ivysaur" }
    ]);
    expect(mon.name).toBe("Ivysaur");
  });
});
