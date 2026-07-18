/* =========================================================
   Pokémon Roguelike — Core Logic Module
   ---------------------------------------------------------
   Pure, DOM-independent game logic extracted from the inline
   script so it can be unit tested in Node and reused in the
   browser. Exposed as a UMD module:
     - Node:    const PokemonCore = require('./js/pokemon-core.js');
     - Browser: window.PokemonCore
   ========================================================= */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PokemonCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Master Pokémon data (base species definitions). */
  const allPokemon = {
    Bulbasaur: { name: "Bulbasaur", type: "Grass", hp: 45, moves: [{ name: "Tackle", power: 10, type: "Normal" }, { name: "Vine Whip", power: 15, type: "Grass" }],
      evolvesTo: { name: "Ivysaur", level: 16, hp: 60, moves: [{ name: "Vine Whip", power: 20, type: "Grass" }, { name: "Tackle", power: 10, type: "Normal" }],
        evolvesTo: { name: "Venusaur", level: 32, hp: 90, moves: [{ name: "Razor Leaf", power: 25, type: "Grass" }, { name: "Solar Beam", power: 35, type: "Grass" }] } } },
    Charmander: { name: "Charmander", type: "Fire", hp: 39, moves: [{ name: "Scratch", power: 10, type: "Normal" }, { name: "Ember", power: 15, type: "Fire" }],
      evolvesTo: { name: "Charmeleon", level: 16, hp: 58, moves: [{ name: "Flamethrower", power: 25, type: "Fire" }, { name: "Slash", power: 20, type: "Normal" }],
        evolvesTo: { name: "Charizard", level: 36, hp: 100, moves: [{ name: "Fire Blast", power: 40, type: "Fire" }, { name: "Air Slash", power: 30, type: "Flying" }] } } },
    Squirtle: { name: "Squirtle", type: "Water", hp: 44, moves: [{ name: "Tackle", power: 10, type: "Normal" }, { name: "Water Gun", power: 15, type: "Water" }],
      evolvesTo: { name: "Wartortle", level: 16, hp: 59, moves: [{ name: "Bubblebeam", power: 20, type: "Water" }, { name: "Bite", power: 15, type: "Normal" }],
        evolvesTo: { name: "Blastoise", level: 36, hp: 95, moves: [{ name: "Hydro Pump", power: 40, type: "Water" }, { name: "Skull Bash", power: 30, type: "Normal" }] } } },

    Pidgey: { name: "Pidgey", type: "Flying", hp: 35, moves: [{ name: "Tackle", power: 8, type: "Normal" }, { name: "Gust", power: 12, type: "Flying" }],
      evolvesTo: { name: "Pidgeotto", level: 18, hp: 63, moves: [{ name: "Wing Attack", power: 20, type: "Flying" }, { name: "Quick Attack", power: 15, type: "Normal" }],
        evolvesTo: { name: "Pidgeot", level: 36, hp: 95, moves: [{ name: "Hurricane", power: 40, type: "Flying" }, { name: "Hyper Beam", power: 45, type: "Normal" }] } } },
    Rattata: { name: "Rattata", type: "Normal", hp: 30, moves: [{ name: "Tackle", power: 8, type: "Normal" }, { name: "Bite", power: 12, type: "Normal" }],
      evolvesTo: { name: "Raticate", level: 20, hp: 55, moves: [{ name: "Hyper Fang", power: 20, type: "Normal" }, { name: "Crunch", power: 25, type: "Dark" }] } },
    Pikachu: { name: "Pikachu", type: "Electric", hp: 35, moves: [{ name: "Quick Attack", power: 10, type: "Normal" }, { name: "Thunder Shock", power: 15, type: "Electric" }],
      evolvesTo: { name: "Raichu", level: 22, hp: 70, moves: [{ name: "Thunderbolt", power: 30, type: "Electric" }, { name: "Iron Tail", power: 25, type: "Steel" }] } },
    Oddish: { name: "Oddish", type: "Grass", hp: 40, moves: [{ name: "Absorb", power: 12, type: "Grass" }, { name: "Tackle", power: 8, type: "Normal" }],
      evolvesTo: { name: "Gloom", level: 21, hp: 65, moves: [{ name: "Acid", power: 15, type: "Poison" }, { name: "Razor Leaf", power: 20, type: "Grass" }],
        evolvesTo: { name: "Vileplume", level: 36, hp: 90, moves: [{ name: "Petal Dance", power: 30, type: "Grass" }, { name: "Sludge Bomb", power: 30, type: "Poison" }] } } },
    Zubat: { name: "Zubat", type: "Flying", hp: 30, moves: [{ name: "Leech Life", power: 10, type: "Bug" }, { name: "Bite", power: 12, type: "Normal" }],
      evolvesTo: { name: "Golbat", level: 22, hp: 75, moves: [{ name: "Poison Fang", power: 25, type: "Poison" }, { name: "Wing Attack", power: 20, type: "Flying" }],
        evolvesTo: { name: "Crobat", level: 36, hp: 90, moves: [{ name: "Air Slash", power: 28, type: "Flying" }, { name: "Poison Fang", power: 22, type: "Poison" }] } } },

    /* Legendary */
    Mewtwo: { name: "Mewtwo", type: "Psychic", hp: 120, moves: [{ name: "Confusion", power: 25, type: "Psychic" }, { name: "Psychic", power: 35, type: "Psychic" }] }
  };

  /* Deep clone via JSON round-trip (data is plain JSON). */
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /* Build a battle-ready Pokémon instance from a base species definition. */
  function createPokemonFromBase(base) {
    const copy = deepClone(base);
    return {
      name: copy.name,
      type: copy.type,
      maxHp: copy.hp,
      hp: copy.hp,
      moves: copy.moves,
      evolvesTo: copy.evolvesTo || null,
      level: 1,
      exp: 0,
      expToNext: 3 // small initial curve
    };
  }

  /* Simple type-effectiveness rules. Returns a damage multiplier. */
  function typeEffectiveness(moveType, targetType) {
    if (moveType === "Fire" && targetType === "Grass") return 2;
    if (moveType === "Grass" && targetType === "Water") return 2;
    if (moveType === "Water" && targetType === "Fire") return 2;
    return 1;
  }

  /* Catch-rate multiplier for a given ball type. */
  function ballMultiplier(ballType) {
    if (ballType === "greatball") return 1.5;
    if (ballType === "ultraball") return 2;
    return 1;
  }

  /* Probability (0..1) of catching an enemy with the given ball.
     Lower enemy HP => higher chance; Mewtwo is much harder. Pure: no
     randomness and no side effects (does not deduct balls). */
  function catchChance(enemy, ballType) {
    const multiplier = ballMultiplier(ballType);
    let baseChance = 0.5 * (1 - (enemy.hp / enemy.maxHp));
    if (enemy.name === "Mewtwo") baseChance *= 0.25;
    return baseChance * multiplier;
  }

  /* Damage a move deals to a target of the given type (minimum 1). */
  function computeDamage(move, targetType) {
    const mult = typeEffectiveness(move.type, targetType);
    return Math.max(1, Math.floor(move.power * mult));
  }

  /* Evolve a mon in place as far as its level allows. Mutates `mon`
     and returns an ordered list of { from, to } evolution events. */
  function evolve(mon) {
    const events = [];
    while (mon.evolvesTo && mon.level >= mon.evolvesTo.level) {
      const evo = deepClone(mon.evolvesTo);
      const fromName = mon.name;
      mon.name = evo.name;
      mon.type = evo.type || mon.type;
      mon.maxHp = evo.hp;
      mon.hp = mon.maxHp;
      mon.moves = evo.moves || mon.moves;
      mon.evolvesTo = evo.evolvesTo || null;
      mon.exp = 0;
      mon.expToNext = Math.max(3, mon.expToNext + 2);
      events.push({ from: fromName, to: evo.name });
    }
    return events;
  }

  /* Apply EXP to a mon, handling level-ups and evolutions in place.
     Mutates `mon` and returns an ordered event list describing what
     happened so the caller can render logs/UI:
       { type: 'exp',     name, amount }
       { type: 'levelup', name, level }
       { type: 'evolve',  from, to }   */
  function applyExp(mon, amount) {
    const events = [{ type: "exp", name: mon.name, amount: amount }];
    mon.exp += amount;
    while (mon.exp >= mon.expToNext) {
      mon.exp -= mon.expToNext;
      mon.level++;
      // simple growth: +5 HP per level, +2 power to each move
      mon.maxHp += 5;
      mon.hp = mon.maxHp;
      mon.moves.forEach(function (m) { m.power += 2; });
      events.push({ type: "levelup", name: mon.name, level: mon.level });
      evolve(mon).forEach(function (e) {
        events.push({ type: "evolve", from: e.from, to: e.to });
      });
    }
    return events;
  }

  return {
    allPokemon: allPokemon,
    deepClone: deepClone,
    createPokemonFromBase: createPokemonFromBase,
    typeEffectiveness: typeEffectiveness,
    ballMultiplier: ballMultiplier,
    catchChance: catchChance,
    computeDamage: computeDamage,
    evolve: evolve,
    applyExp: applyExp
  };
});
