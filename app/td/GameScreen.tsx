"use client";

import {
  useEffect,
  useRef,
  useState,
  useReducer,
  type CSSProperties,
  type ReactNode,
  type PointerEvent,
} from "react";
import {
  Battle,
  cell,
  consumerPercent,
  consumerWaveCap,
  enemyHealth,
  enemySpeed,
  finalHpMultiplier,
  iceImmune,
  killReward,
  refund,
  experience,
  items,
  maps,
  monsters,
  priorities,
  shieldFraction,
  shieldThresholds,
  size,
  squidBurst,
  squidPeriod,
  stats,
  threshold,
  wave40SpeedBonus,
  wavePlan,
  xOf,
  yOf,
  type Priority,
  type Tower,
} from "./game";
import { cup, dimensions, pixels, ship, units, weapons, type Sprite } from "./sprites";
import { painter } from "./render";
import { SoundPlayer } from "./sound";

const key = (i: number, endless: boolean) => "weirdmal.orc-invasion." + i + (endless ? ".endless" : "");
const number = (value: number) => value.toLocaleString("en-US");
const damageFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const accent = (i: number) => ({ "--accent": maps[i].tint }) as CSSProperties;
const boardCursors = ["ion-frost", "ion-ember", "ion-void"];

const abilities: Record<number, string> = {
  7: `Double speed for ${squidBurst}s on spawn and every ${squidPeriod}s after that.`,
  8: "Gains a shield worth 30% of max HP below 66% and again below 33% health.",
  9: "Burns two random towers on spawn. No refund. Buildings are safe.",
};

function readBest(i: number, endless: boolean) {
  try {
    return Number(localStorage.getItem(key(i, endless))) || 0;
  } catch {
    return 0;
  }
}
function Pixel({ art, width = 32 }: { art: Sprite; width?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      viewBox={"0 0 " + dimensions(art).join(" ")}
      shapeRendering="crispEdges"
    >
      {pixels(art).map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  );
}
const icons = {
  help: "M9 8V5H16V10H12V14 M12 17V19 M5 2H19V4H22V20H19V22H5V20H2V4H5Z",
  full: "M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15",
  exit: "M9 3V9H3 M15 3V9H21 M21 15H15V21 M3 15H9V21",
  close: "M4 4L20 20 M20 4L4 20",
  pause: "M6 4H9V20H6Z M15 4H18V20H15Z",
  arrow: "M3 12H20 M13 5L20 12L13 19",
  scout: "M2 5H8L12 7L16 5H22V18H16L12 20L8 18H2Z M12 7V20",
  sound: "M3 9H7L12 5V19L7 15H3Z M15 9Q18 12 15 15 M18 6Q24 12 18 18",
  mute: "M3 9H7L12 5V19L7 15H3Z M16 9L22 15 M22 9L16 15",
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="20"
      height="20"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const soundKey = "weirdmal.orc-invasion.sound";
const defaultVolume = 35;

function useGameSound() {
  const [player] = useState(() => new SoundPlayer());
  const [settings, setSettings] = useState({ volume: defaultVolume, muted: false });
  useEffect(() => {
    let restored = { volume: defaultVolume, muted: false };
    try {
      const saved = JSON.parse(localStorage.getItem(soundKey) ?? "null");
      if (Number.isInteger(saved?.volume) && saved.volume >= 0 && saved.volume <= 100) {
        restored = { volume: saved.volume, muted: saved.muted === true };
      }
    } catch { /* Storage is optional. */ }
    player.setVolume(restored.muted ? 0 : restored.volume / 100);
    const frame = requestAnimationFrame(() => setSettings(restored));
    const unlock = () => player.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("click", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
      player.dispose();
    };
  }, [player]);

  function update(volume: number, muted: boolean) {
    setSettings({ volume, muted });
    player.setVolume(muted ? 0 : volume / 100);
    if (!muted) player.unlock();
    try {
      localStorage.setItem(soundKey, JSON.stringify({ volume, muted }));
    } catch { /* Keep the current session's settings. */ }
  }
  const silent = settings.muted || settings.volume === 0;
  function toggle() {
    update(settings.volume || defaultVolume, !silent);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "m") toggle();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  return { player, volume: settings.volume, silent, toggle, update };
}
type GameSound = ReturnType<typeof useGameSound>;

function SoundControls({ sound }: { sound: GameSound }) {
  const label = sound.silent ? "Unmute game" : "Mute game";
  return (
    <div className="sound-controls" data-silent={sound.silent}>
      <button className="square" title={label + " (M)"} aria-label={label} aria-keyshortcuts="M" onClick={sound.toggle}>
        <Icon name={sound.silent ? "mute" : "sound"} />
      </button>
      <input
        type="range"
        min="0"
        max="100"
        value={sound.volume}
        aria-label="Game volume"
        aria-valuetext={sound.volume + "%"}
        title={"Game volume · " + sound.volume + "%"}
        onChange={(e) => sound.update(e.target.valueAsNumber, false)}
        onPointerUp={() => sound.player.play("build")}
        onKeyUp={(e) => { if (e.key.startsWith("Arrow")) sound.player.play("build"); }}
      />
    </div>
  );
}

function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

function Guide({ close }: { close: () => void }) {
  return (
    <Modal title="How to play" close={close}>
      <button className="square dismiss" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>
      <p>
        Defend the green exit for 40 waves in Classic or keep fighting in Endless. The third escape ends your run.
      </p>
      <h3>Build your defense</h3>
      <p>
        Choose a tower with <b>1–5</b> or a building with <b>6–7</b>. Place it on empty ground near the
        glowing road. Towers 1–4 stay selected for repeat builds. Press <b>Esc</b> or right-click to stop.
        On touchscreens, tap once to preview and again to confirm.
      </p>
      <p>
        Start with three archers or a laser and an archer. Cover both routes on Ember Rift. Press <b>Space</b>{" "}
        to launch a wave or pause combat. <b>Esc</b> cancels a selection or opens the pause menu.
        Press <b>M</b> to mute or unmute. The pause menu also has a volume slider.
      </p>
      <p>
        Select the wave number or press <b>W</b> to pause and scout upcoming enemies. Select a damage tower
        and press <b>T</b> or use the targeting buttons. First aims closest to the exit, Strong picks the
        most HP left and Fast picks the highest current speed. Ties go to the enemy closest to the exit.
        Cannons skip enemies expected to escape before the shell lands.
      </p>
      <h3>Upgrade and adapt</h3>
      <p>
        Select a tower marked <b>+</b> and press <b>U</b> to upgrade. Each shot or pulse earns 1 XP. The first
        upgrade needs 25 XP. Specialization needs 50 more XP, with a 3 XP bonus for the first kill. Press{" "}
        <b>U</b> then <b>1</b> or <b>2</b> to pick a path. Freeze has one upgrade.
      </p>
      <p>
        Twin arrows send the second arrow to another target if the first kills. For lasers, Overclock
        deals more sustained damage against light armor. Heavy beam wins against armor above 55%.
      </p>
      <p>
        BOB grants a permanent roadblock every three cleared waves, starting immediately. Press <b>B</b> between
        waves to place a block. You can build on top of it. The Consumer adds {consumerPercent}% to kill
        rewards, up to {consumerWaveCap} bonus gold per wave. You can build one BOB, one Consumer and one
        Magnetic-X Freeze at a time.
      </p>
      <p>
        Select any tower or building to sell it for 60% of its cost, including upgrades. You can rebuild it
        later. Selling BOB keeps its blocks and remaining cooldown. The end-of-run report includes sold
        towers and counts damage to health and shields after armor. Tower numbers follow build order.
      </p>
      <h3>Boss abilities</h3>
      {[7, 8, 9].map((k) => <p key={k}><b>{monsters[k].name}</b> · {abilities[k]}</p>)}
      <p>
        Bosses arrive last on waves 10, 20 and 30. The squid and dragon resist slows and freezes.
        Cannons deal 5% less damage to Squid and Big Giant and 10% less to Dragon.
        Wave 40 sends three groups of Squid, Big Giant and Dragon, two seconds apart.
        All nine bosses have {finalHpMultiplier}× HP, move {wave40SpeedBonus}% faster and are immune to slows and freezes.
        Each Dragon attacks separately. You can rebuild on a burned tile. Try Strong targeting on
        cannons against a single boss and Fast to target sprinting Squids in the finale.
      </p>
      <h3>Endless mode</h3>
      <p>
        Survive wave 40 to continue with stronger enemies and faster spawns. The boss cycle repeats,
        adding one extra trio every 40 waves. Each map records your highest cleared wave separately.
      </p>
      <h3>Gold and Classic scoring</h3>
      <p>
        Only kills earn gold. At waves 11 and 21, kill rewards drop by 5 gold each time, or 7 for
        Armored Orcs and Armored Elves. The Consumer bonus applies after these reductions.
      </p>
      <p>
        Victory score = 600 × lives × gold ÷ game seconds. Timing begins on wave 1 and includes build breaks.
        Pausing stops the clock. Each map keeps its best score in this browser.
      </p>
      <button className="primary" onClick={close}>
        Got it
      </button>
    </Modal>
  );
}

function Menu({ play, endless, setEndless, sound }: {
  play: (i: number) => void;
  endless: boolean;
  setEndless: (value: boolean) => void;
  sound: GameSound;
}) {
  const [scores, setScores] = useState<number[]>([]);
  const [help, setHelp] = useState(false);
  const [full, setFull] = useState(false);
  const [canFull, setCanFull] = useState(false);
  const { player } = sound;
  useEffect(() => {
    const sync = () => player.setMenu(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      player.setMenu(false);
    };
  }, [player]);
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    const refresh = () => setScores(maps.map((_, i) => readBest(i, endless)));
    const id = requestAnimationFrame(() => {
      sync();
      refresh();
      setCanFull(document.fullscreenEnabled);
    });
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("storage", refresh);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("storage", refresh);
    };
  }, [endless]);
  return (
    <div className="menu">
      <header>
        <div className="brand">
          <Pixel art={ship} width={34} />
          WeirdMal
        </div>
        <div className="row">
          <SoundControls sound={sound} />
          <button className="manual" onClick={() => setHelp(true)}>
            <Icon name="help" />
            How to play
          </button>
          {canFull && (
            <button
              className="square"
              aria-label={full ? "Exit fullscreen" : "Fullscreen"}
              onClick={() => {
                const change = full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen();
                change.catch(() => setCanFull(false));
              }}
            >
              <Icon name={full ? "exit" : "full"} />
            </button>
          )}
        </div>
      </header>
      <div className="menuContent">
        <div className="title">
          <h1 aria-label="Orc Invasion">
            <span data-word="ORC">ORC</span> <span data-word="INVASION">INVASION</span>
          </h1>
          <div className="sub">
            <i />
            Tower Defense
            <i />
          </div>
        </div>
        <div className="modes" role="group" aria-label="Game mode">
          <button aria-pressed={!endless} onClick={() => setEndless(false)}>Classic · 40 waves</button>
          <button aria-pressed={endless} onClick={() => setEndless(true)}>Endless <span aria-hidden="true">∞</span></button>
        </div>
        <h2 className="selectMap">Select a map</h2>
        <div className="maps">
          {maps.map((m, i) => (
            <button className="sector" key={m.name} style={accent(i)} onClick={() => play(i)}>
              <span className="scene" style={{ backgroundPositionX: i * 50 + "%" }} />
              <span className="mapId">Map 0{i + 1}</span>
              <span className="difficulty">
                {[1, 2, 3].map((n) => <i key={n} className={n <= i + 1 ? "lit" : ""} />)}
                {["Easy", "Normal", "Hard"][i]}
              </span>
              <span className="mapDetail">
                <span className="mapName">{m.name}</span>
                <span className="record">
                  <Pixel art={cup} width={21} />
                  {endless ? "Best wave" : "High score"} <b>{number(scores[i] ?? 0)}</b>
                </span>
              </span>
              <span className="go">
                <Icon name="arrow" />
              </span>
            </button>
          ))}
        </div>
      </div>
      {help && <Guide close={() => setHelp(false)} />}
    </div>
  );
}

function Scout({ b, close }: { b: Battle; close: () => void }) {
  const [wave, setWave] = useState(b.nextWave);
  const plan = wavePlan(wave);
  const kinds = [...new Set(plan.order)];
  const gold = plan.order.reduce((sum, k) => sum + killReward(k, wave, false), 0);
  const bonus = b.uniqueTower(6) ? Math.min(consumerWaveCap, gold * consumerPercent / 100) : 0;
  const nextBoss = (Math.floor(wave / 10) + 1) * 10;
  const last = !b.endless && wave === 40;
  return (
    <Modal title="Scout waves" close={close}>
      <button className="square dismiss" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>
      <div className="wave-nav">
        <button
          className="square"
          aria-label="Previous wave"
          disabled={wave === b.nextWave}
          onClick={() => setWave(wave - 1)}
        >
          <Icon name="arrow" />
        </button>
        <h3>Wave {wave} / {b.endless ? "∞" : 40}</h3>
        <button className="square" aria-label="Next wave" disabled={last} onClick={() => setWave(wave + 1)}>
          <Icon name="arrow" />
        </button>
      </div>
      <div className="wave-jumps">
        <button disabled={wave === b.nextWave} onClick={() => setWave(b.nextWave)}>
          Current · {b.nextWave}
        </button>
        <button disabled={last} onClick={() => setWave(nextBoss)}>
          {!b.endless && nextBoss >= 40 ? "Finale" : "Next boss"} · {last ? 40 : nextBoss}
        </button>
      </div>
      <div className="scout-summary">
        {plan.order.length} enemies · <b>{number(gold + bonus)} gold</b> for all kills
      </div>
      {kinds.map((k) => {
        const m = monsters[k];
        return (
          <div className="scout-unit" key={k}>
            <Pixel art={units[k]} width={36} />
            <div>
              <strong>{m.name} ×{plan.order.filter((n) => n === k).length}</strong>
              <div>{number(enemyHealth(k, wave, plan.scale))} HP · {m.armor}% armor · {enemySpeed(k, wave)} tiles/s</div>
              {m.cannonResistance && (
                <div className="trait">
                  Boss · {m.cannonResistance * 100}% cannon resist
                  {iceImmune(k, wave) && " · Ice immune"}
                  <div className="ability">{abilities[k]}</div>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <p>
        {plan.trioWave ? `${plan.bosses.length / 3} trios, two seconds apart. Up to ${plan.bosses.length / 3 * 2} towers can burn.`
          : plan.bosses.length ? "The boss follows the last escort by half a second."
          : kinds.some((k) => monsters[k].armor) ? "Armor reduces damage. Use piercing lasers or cannons."
          : "Cover long stretches of the road to get more shots per tower."}
      </p>
      <button className="primary" onClick={close}>Back to defense</button>
    </Modal>
  );
}

const priorityHints = {
  First: "Closest to the exit",
  Strong: "Most health remaining",
  Fast: "Highest current speed",
};

function Details({
  b,
  t,
  choosing,
  upgrade,
  target,
}: {
  b: Battle;
  t: Tower;
  choosing: boolean;
  upgrade: (level: number) => void;
  target: (priority: Priority) => void;
}) {
  const item = items[t.kind],
    price = item.upgrades[t.level];
  const need = threshold(t);
  return (
    <div className="details">
      <div className="row">
        <Pixel art={weapons[t.kind]} />
        <h3>{item.name} #{t.id}</h3>
      </div>
      {t.kind === 5 ? (
        <p>{b.blocks.size} permanent blocks · Build towers on top.</p>
      ) : t.kind === 6 ? (
        <>
          <p>+{consumerPercent}% gold on kills</p>
          <p>Wave {b.nextWave} bonus · <b>{number(b.running ? b.waveBonus : 0)} / {consumerWaveCap} gold</b></p>
          <p>Bonus gold earned · <b>{number(t.bonusGold)}</b></p>
        </>
      ) : (
        <>
          <Attributes kind={t.kind} level={t.level} />
          {t.kind < 4 && (
            <div className="targeting" role="group" aria-label="Target priority">
              <kbd>T</kbd>
              {priorities.map((priority) => (
                <button
                  key={priority}
                  title={priorityHints[priority]}
                  aria-pressed={t.priority === priority}
                  onClick={() => target(priority)}
                >
                  {priority}
                </button>
              ))}
            </div>
          )}
          {price ? (
            <>
              <p>
                {choosing ? "Pick a path" : t.level ? "Specialize" : "Upgrade"} ·{" "}
                {Math.min(experience(t), need)} / {need} XP · <b>{price} gold</b>
                {b.canUpgrade(t) && !choosing && (
                  <>
                    {" "}
                    · <kbd>U</kbd>
                  </>
                )}
              </p>
              {(t.level ? [2, 3] : [1]).map((level) => (
                <button
                  key={level}
                  className="upgrade"
                  disabled={!b.canUpgrade(t)}
                  onClick={() => upgrade(level)}
                >
                  {choosing && <kbd>{level - 1}</kbd>}
                  {item.paths[level - 1]}
                </button>
              ))}
            </>
          ) : (
            <p>Max level · {item.paths[t.level - 1]}</p>
          )}
        </>
      )}
    </div>
  );
}

function Attributes({ kind, level }: { kind: number; level: number }) {
  if (kind >= 5) return null;
  const { range, damage, pierce, delay } = stats(kind, level);
  return (
    <div className="attrs">
      <span>
        {kind === 2
          ? "Splash"
          : kind === 4
            ? "Freeze"
            : damage + (kind === 0 && level === 2 ? " × 2" : "") + " DMG"}
      </span>
      <span>{range === 30 ? "Map" : range + " tiles"}</span>
      <span>{delay}s</span>
      {kind !== 4 && <span>{pierce}% pierce</span>}
    </div>
  );
}

function CombatReport({ b }: { b: Battle }) {
  const [sort, setSort] = useState<"damage" | "kills">("damage");
  const towers = b.towerHistory.filter((t) => t.kind < 5);
  if (!towers.length) return <p>No towers built this run.</p>;

  towers.sort((a, b) => b[sort] - a[sort] || b.damage - a.damage || a.id - b.id);
  const peak = towers[0][sort];
  return (
    <section className="combat-report" aria-label="Combat report">
      <div className="report-heading">
        <h3>Combat report</h3>
        <strong>{damageFormat.format(b.damage)} damage</strong>
      </div>
      <div className="report-list" tabIndex={0} role="region" aria-label="Tower statistics">
        <table aria-label="Damage and kills per tower">
          <thead>
            <tr>
              <th scope="col">Tower</th>
              {(["damage", "kills"] as const).map((field) => (
                <th scope="col" key={field} aria-sort={sort === field ? "descending" : "none"}>
                  <button onClick={() => setSort(field)}>
                    {field === "damage" ? "Damage" : "Kills"}
                    <span aria-hidden="true">{sort === field ? "↓" : "↕"}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {towers.map((t) => {
              const item = items[t.kind];
              const path = t.level >= 2 ? item.paths[t.level - 1].split(" · ")[0] : t.level ? "Upgraded" : "Base";
              const position = String.fromCharCode(65 + xOf(t.p)) + (yOf(t.p) + 1);
              return (
                <tr key={t.id}>
                  <th scope="row">
                    <div className="report-tower">
                      <Pixel art={weapons[t.kind]} width={28} />
                      <div>
                        {item.name} #{t.id}
                        <small>
                          {position} · {path}{!b.towers.includes(t) && <em> · {t.burned ? "Burned" : "Sold"}</em>}
                        </small>
                      </div>
                    </div>
                    <div className="report-bar" style={{ width: (peak ? (100 * t[sort]) / peak : 0) + "%" }} />
                  </th>
                  <td>{damageFormat.format(t.damage)}</td>
                  <td>{number(t.kills)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Arena({ index, endless, leave, sound }: {
  index: number;
  endless: boolean;
  leave: () => void;
  sound: GameSound;
}) {
  const { player } = sound;
  const [b, setBattle] = useState(() => new Battle(index, endless));
  const [kind, pick] = useState(-1);
  const [selected, inspect] = useState<Tower>();
  const [choosing, setChoosing] = useState(false);
  const [tab, setTab] = useState(0);
  const [hover, aim] = useState(-1);
  const [note, say] = useState("");
  const [help, setHelp] = useState(false);
  const [saved, setSaved] = useState(true);
  const [scouting, setScouting] = useState(false);
  const [best, setBest] = useState(() => readBest(index, endless));
  const [, change] = useReducer((v) => v + 1, 0);
  const surface = useRef<HTMLCanvasElement>(null);
  const inspecting = kind >= 0 && kind < 4 && hover >= 0 && b.towerAt(hover);
  const previewKind = inspecting ? -1 : kind;
  const cursor = useRef({ kind: previewKind, hover, selected });
  useEffect(() => {
    cursor.current = { kind: previewKind, hover, selected };
  }, [previewKind, hover, selected]);

  function upgrade(level: number) {
    if (selected) b.upgrade(selected, level);
    setChoosing(false);
    change();
  }
  function target(priority: Priority) {
    if (selected) b.setPriority(selected, priority);
    change();
  }
  function scout(open: boolean) {
    if (open) player.stop();
    b.setPaused(open);
    setScouting(open);
  }
  function clear() {
    setChoosing(false);
    pick(-1);
    inspect(undefined);
    say("");
    aim(-1);
  }
  function choose(i: number) {
    clear();
    setTab(i >= 5 ? 1 : 0);
    const existing = b.uniqueTower(i);
    if (existing) inspect(existing);
    else pick(kind === i ? -1 : i);
  }
  function toggleBlock() {
    if (!b.uniqueTower(5) || b.running || b.blockWait) return;
    clear();
    if (kind !== 7) pick(7);
  }
  function pause() {
    if (!b.paused) player.stop();
    b.setPaused(!b.paused);
    change();
  }
  function launch() {
    if (kind === 7) clear();
    say("");
    b.start();
    change();
  }
  function place(p: number) {
    if (b.end || b.paused || p < 0) return;
    const occupant = b.towerAt(p);
    if (kind === -1 || (kind < 4 && occupant)) {
      clear();
      if (occupant) {
        inspect(occupant);
        setTab(occupant.kind >= 5 ? 1 : 0);
      }
      return;
    }
    const reason = b.invalid(kind, p);
    if (reason) {
      say(reason);
      return;
    }
    if (kind === 7) {
      if (b.placeBlock(p)) {
        clear();
        inspect(b.towers.find((t) => t.kind === 5));
      }
      return;
    }
    const t = b.build(kind, p);
    if (t && kind < 4) {
      say("");
      aim(p);
      change();
      return;
    }
    clear();
    if (kind === 5 && !b.running && !b.blockWait) pick(7);
    else inspect(t);
  }

  useEffect(() => {
    b.setSound(player.play);
    const draw = painter(surface.current!, b);
    let lastClear = 0;
    let frame = 0,
      then = performance.now(),
      last = 0,
      acc = 0;
    function tick(now: number) {
      acc += Math.min(0.2, (now - then) / 1000) * b.speed;
      then = now;
      while (acc >= 1 / 60) {
        b.step(1 / 60);
        acc -= 1 / 60;
      }
      const { hover, kind, selected } = cursor.current;
      if (selected?.burned) {
        inspect(undefined);
        setChoosing(false);
      }
      draw(hover, kind, selected?.burned ? undefined : selected);
      if (now - last > 100 || b.end) {
        change();
        last = now;
      }
      if (b.end === "won" || (endless && b.cleared > lastClear)) {
        lastClear = b.cleared;
        const value = Math.max(readBest(index, endless), endless ? b.cleared : b.score);
        setBest(value);
        try {
          localStorage.setItem(key(index, endless), String(value));
        } catch {
          setSaved(false);
        }
      }
      if (!b.end) frame = requestAnimationFrame(tick);
    }
    function hide() {
      if (document.hidden && b.wave && !b.end) {
        player.stop();
        b.setPaused(true);
        change();
      }
    }
    document.addEventListener("visibilitychange", hide);
    frame = requestAnimationFrame(tick);
    return () => {
      b.setSound();
      player.stop();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [b, index, endless, player]);

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (b.end || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLInputElement && e.target.type === "range") return;
      if (e.code === "Space" && e.target instanceof Element && e.target.closest(".sound-controls")) return;
      if (scouting && e.key.toLowerCase() === "w") return scout(false);
      if (b.paused) return;
      if (e.key.toLowerCase() === "b") toggleBlock();
      else if (e.key.toLowerCase() === "w") scout(true);
      else if (e.key.toLowerCase() === "t" && selected)
        target(priorities[(priorities.indexOf(selected.priority) + 1) % priorities.length]);
      else if (e.key.toLowerCase() === "u" && selected && b.canUpgrade(selected)) {
        if (selected.level === 0) upgrade(1);
        else setChoosing(true);
      } else if (choosing && (e.key === "1" || e.key === "2")) {
        upgrade(Number(e.key) + 1);
      } else if (choosing && e.key === "Escape") setChoosing(false);
      else if (/^[1-7]$/.test(e.key)) choose(+e.key - 1);
      else if (e.key === "Escape") {
        if (kind !== -1 || selected) clear();
        else pause();
      } else if (e.code === "Space") {
        e.preventDefault();
        if (b.running) pause();
        else launch();
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const p = hover < 0 ? cell(9, 9) : hover;
        const clamp = (n: number) => Math.max(0, Math.min(size - 1, n));
        aim(
          cell(
            clamp(xOf(p) + Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft")),
            clamp(yOf(p) + Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")),
          ),
        );
        surface.current?.focus();
      } else if (e.key === "Enter" && e.target === surface.current) place(hover);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  function locate(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * size) / rect.width),
      y = Math.floor(((e.clientY - rect.top) * size) / rect.height);
    return x < 0 || x >= size || y < 0 || y >= size ? -1 : cell(x, y);
  }
  function restart() {
    clear();
    setTab(0);
    setSaved(true);
    setBattle(new Battle(index, endless));
  }
  const preview = b.running ? b.plan : wavePlan(b.nextWave);
  const queued = b.running ? preview.order.slice(b.spawned) : preview.order;
  const info =
    kind === 7
      ? "Leave one road tile clear after each entrance and before each exit. You can build on the block."
      : kind >= 0 ? items[kind].info : "";
  const invalid = hover >= 0 && previewKind >= 0 ? b.invalid(previewKind, hover) : "";
  const consumer = !!b.uniqueTower(6);
  const lineup = [...new Set(preview.order)];
  const drops = lineup.map((k) => killReward(k, b.nextWave, consumer, b.running ? b.waveBonus : 0));
  const low = Math.min(...drops);
  const high = Math.max(...drops);
  const won = b.end === "won";
  return (
    <div className="arena" style={accent(index)}>
      <div className="hud">
        <h2>{b.map.name}</h2>
        <button className="wave-button" title="Scout waves (W)" aria-haspopup="dialog" onClick={() => scout(true)}>
          <Icon name="scout" />
          Wave <b>{b.nextWave} / {endless ? "∞" : 40}</b>
        </button>
        <span className="money">
          Gold <b>{number(b.gold)}</b>
        </span>
        <span className="hearts" aria-label={b.lives + " lives"}>
          {"♥".repeat(b.lives)}
          <i>{"♥".repeat(3 - b.lives)}</i>
        </span>
        <span className="timer">{clock(b.time)}</span>
        <SoundControls sound={sound} />
        <button className="square" aria-label="Pause" onClick={pause}>
          <Icon name="pause" />
        </button>
      </div>
      <div className="battle">
        <div className="board">
          <canvas
            aria-label="Defense grid. Choose a tower, then use arrow keys and Enter to build."
            style={{ cursor: `url(/defense/${boardCursors[index]}.png) 4 3, default` }}
            ref={surface}
            tabIndex={0}
            onContextMenu={(e) => {
              e.preventDefault();
              clear();
            }}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                aim(locate(e));
                say("");
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") aim(-1);
            }}
            onPointerUp={(e) => {
              if (e.button !== 0) return;
              const p = locate(e);
              if (e.pointerType !== "mouse" && kind >= 0 && hover !== p && !(kind < 4 && b.towerAt(p))) {
                aim(p);
                say("Tap again to confirm");
              } else place(p);
            }}
          />
          {(invalid || note) && (
            <div className="toast" role="status">
              {invalid || note}
            </div>
          )}
        </div>
        <aside>
          <div className="tabs">
            {["Towers", "Buildings"].map((label, i) => (
              <button
                key={label}
                aria-pressed={tab === i}
                onClick={() => {
                  clear();
                  setTab(i);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="shop">
            {items.map((item, i) => {
              if (Number(i >= 5) !== tab) return null;
              const built = b.uniqueTower(i);
              return (
                <button
                  key={i}
                  aria-pressed={kind === i || selected?.kind === i || (kind === 7 && i === 5)}
                  onClick={() => choose(i)}
                  title={item.info}
                >
                  <kbd>{i + 1}</kbd>
                  <Pixel art={weapons[i]} />
                  <span>{item.name}</span>
                  <b className={!built && item.cost > b.gold ? "costly" : ""}>
                    {built ? (i === 5 && !b.blockWait ? "Ready" : "Built") : item.cost}
                  </b>
                </button>
              );
            })}
          </div>
          {b.uniqueTower(5) && (
            <button
              className="block-ability"
              aria-pressed={kind === 7}
              disabled={b.running || b.blockWait > 0}
              onClick={toggleBlock}
            >
              <kbd>B</kbd>
              <Pixel art={weapons[7]} width={22} />
              BOB
              <span>
                {b.blockWait
                  ? b.blockWait + (b.blockWait === 1 ? " wave left" : " waves left")
                  : b.running
                    ? "After this wave"
                    : kind === 7 ? "Cancel block" : "Place block"}
              </span>
            </button>
          )}
          <div className="context">
            {(selected || kind >= 0) && (
              <button className="cancel" aria-label="Cancel selection" onClick={clear}>
                <Icon name="close" />
              </button>
            )}
            {selected ? (
              <>
                <Details t={selected} b={b} choosing={choosing} upgrade={upgrade} target={target} />
                <button
                  className="sell"
                  title="Refund 60% of the purchase price and paid upgrades"
                  onClick={() => {
                    b.sell(selected);
                    clear();
                  }}
                >
                  Sell · <b>+{refund(selected)} gold</b>
                </button>
              </>
            ) : kind >= 0 ? (
              <>
                <h3>{kind === 7 ? "Place block" : items[kind].name}</h3>
                <Attributes kind={kind} level={0} />
                <p>{info}</p>
                {kind < 4 && <p>Repeat build · Esc or right-click to cancel</p>}
              </>
            ) : preview.trioWave ? (
              <>
                <h3>{endless ? "Boss wave" : "Final wave"} · {preview.bosses.length} bosses</h3>
                <p>{finalHpMultiplier}× HP · Ice immune · Each Dragon burns 2 towers</p>
                {lineup.map((k) => {
                  const total = preview.bosses.filter((kind) => kind === k).length;
                  const active = b.running ? b.mobs.filter((m) => m.kind === k) : [];
                  const pending = queued.filter((kind) => kind === k).length;
                  const perBoss = enemyHealth(k, b.nextWave, preview.scale);
                  const capacity = k === 8 ? perBoss * (1 + shieldFraction * shieldThresholds.length) : perBoss;
                  const hp = Math.ceil(active.reduce((sum, m) => {
                    const reserve = k === 8 ? (shieldThresholds.length - m.shieldsUsed) * m.max * shieldFraction : 0;
                    return sum + m.hp + m.shield + reserve;
                  }, pending * capacity));
                  return (
                    <div className="boss" key={k}>
                      <Pixel art={units[k]} width={25} />
                      <span>{monsters[k].name} ×{active.length + pending}</span>
                      <progress aria-label={monsters[k].name + " health including shields"} value={hp} max={Math.ceil(capacity * total)} />
                      {number(hp)}
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                <h3>
                  {b.running ? "In combat · " + b.remaining + " left" : "Incoming · " + preview.order.length + " enemies"}
                </h3>
                <div className="lineup">
                  {lineup.map((k) => {
                    const count = b.mobs.filter((m) => m.kind === k).length + queued.filter((n) => n === k).length;
                    return (
                      <span key={k} title={monsters[k].name} className={count ? "" : "cleared"}>
                        <Pixel art={units[k]} width={28} />
                        ×{count}
                      </span>
                    );
                  })}
                </div>
                <p>
                  {!b.wave
                    ? "Build beside the road. Stop enemies before they reach the green exit."
                    : preview.bosses.length
                      ? monsters[preview.bosses[0]].name + " · " + abilities[preview.bosses[0]]
                      : "Gold per kill · " + (low === high ? low : low + "–" + high)}
                </p>
              </>
            )}
          </div>
          <div className="launch">
            <div className="row">
              <button
                aria-pressed={b.auto}
                onClick={() => {
                  b.toggleAuto();
                  change();
                }}
              >
                Auto {b.auto ? "on" : "off"}
              </button>
              <button
                aria-label="Game speed"
                onClick={() => {
                  b.cycleSpeed();
                  change();
                }}
              >
                {b.speed}×
              </button>
            </div>
            <button className="primary" disabled={b.running} onClick={launch}>
              {b.running
                ? "Wave " + b.wave + " · " + b.remaining + " left"
                : "Start wave " + b.nextWave + (b.auto && b.wave ? " · " + Math.ceil(b.countdown) + "s" : "")}
            </button>
          </div>
        </aside>
      </div>
      {scouting && <Scout b={b} close={() => scout(false)} />}
      {(b.paused || b.end) && !help && !scouting && (
        <Modal
          title={b.end ? (won ? "Sector defended" : "Sector lost") : "Paused"}
          close={b.end ? leave : pause}
        >
          <div className="summary">
            <h3>
              {b.map.name} · Wave {b.wave} / {endless ? "∞" : 40}
            </h3>
            <p>
              {number(b.kills)} kills · {clock(b.time)} · {number(b.gold)} gold
            </p>
            {endless && (
              <p>Endless · {b.cleared} cleared · {saved ? "Best wave " + number(best) : "Browser storage unavailable"}</p>
            )}
            {won && (
              <>
                <h2>{number(b.score)} points</h2>
                <p>{saved ? "High score " + number(best) : "Browser storage unavailable"}</p>
              </>
            )}
          </div>
          {b.end && <CombatReport b={b} />}
          {!b.end && <SoundControls sound={sound} />}
          {!b.end && (
            <button className="primary" onClick={pause}>
              Resume
            </button>
          )}
          <button className={b.end ? "primary" : ""} onClick={restart}>
            {b.end ? "Play again" : "Restart"}
          </button>
          {!b.end && <button onClick={() => setHelp(true)}>How to play</button>}
          <button onClick={leave}>Map selection</button>
        </Modal>
      )}
      {help && <Guide close={() => setHelp(false)} />}
    </div>
  );
}

export default function Game() {
  const sound = useGameSound();
  const [index, play] = useState(-1);
  const [endless, setEndless] = useState(false);
  return (
    <main className="td">
      {index < 0
        ? <Menu play={play} endless={endless} setEndless={setEndless} sound={sound} />
        : <Arena index={index} endless={endless} leave={() => play(-1)} sound={sound} />}
    </main>
  );
}
