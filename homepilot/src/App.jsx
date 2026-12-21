import { useState, useEffect, useCallback, useRef } from "react";
import { ShoppingCart, CreditCard, Plus, X, Check, Store, User, Loader2, Trash2, Calendar, Home, ListChecks, Star, GripVertical, MapPin, UtensilsCrossed, Pencil, Baby, ClipboardPaste, Palette } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const THEME = {
  bg: "#F5F4F9",
  surface: "#FFFFFF",
  surfaceAlt: "#EFEEF7",
  border: "#E3E1EF",
  borderStrong: "#CFCDE2",

  text: "#17182A",
  textMuted: "#6E6F88",
  textFaint: "#9A9BB0",

  accent: "#8175D6",
  accentDeep: "#5A4CB8",
  accentSoft: "#EEECFA",
  accentOnDark: "#C9C2F5",

  headerBg: "linear-gradient(135deg, #0F1018, #232538)",
  headerText: "#F1F0F7",
  headerTextMuted: "rgba(241,240,247,0.72)",

  radius: 10,
  radiusLg: 14,
  shadowSm: "0 1px 2px rgba(20,18,45,0.06)",
  shadowMd: "0 6px 18px rgba(20,18,45,0.10)",
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;
const HOUSEHOLD_ID = "homepilot";
const HOUSEHOLD_EMAIL = "household@homepilot.app";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function fetchHousehold() {
  const { data, error } = await supabase
    .from("household")
    .select("data,updated_at")
    .eq("id", HOUSEHOLD_ID)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function pushHousehold(nextData) {
  const updated_at = new Date().toISOString();
  const { data, error } = await supabase
    .from("household")
    .update({ data: nextData, updated_at })
    .eq("id", HOUSEHOLD_ID)
    .select("data,updated_at")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

const OWNER_COLORS = {
  Emile: { bg: "#2B7A4B", text: "#FFFFFF" },
  Emily: { bg: "#6B4E9C", text: "#FFFFFF" },
  Samen: { bg: "#C8272A", text: "#FFFFFF" },
};

const STORE_COLORS = {
  "Albert Heijn": { bg: "#00539B", text: "#FFFFFF" },
  "Amazing Oriental": { bg: "#2B7A4B", text: "#FFFFFF" },
  Makro: { bg: "#FFCB05", text: "#0F2A4A" },
};
const DEFAULT_STORES = ["Albert Heijn", "Amazing Oriental", "Makro"];
const COLOR_CHOICES = [
  "#00539B", "#C8272A", "#FFCB05", "#2B7A4B", "#6B4E9C", "#E08A2C", "#2E86DE", "#0F2A4A",
  "#E0457B", "#14A3A3", "#7A4A2A", "#6B7785", "#8BC34A", "#F5A623", "#D84315", "#3F51B5", "#00897B", "#111111",
];
const CARD_COLORS = COLOR_CHOICES;

function readableTextOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#FFFFFF";
  const n = parseInt(m[1], 16);
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  const whiteContrast = 1.05 / (L + 0.05);
  const darkContrast = (L + 0.05) / (0.022 + 0.05);
  return whiteContrast >= darkContrast ? "#FFFFFF" : "#0F2A4A";
}

const STORE_COLOR_PALETTE = COLOR_CHOICES.map((bg) => ({ bg, text: readableTextOn(bg) }));

function ColorChoices({ value, onChange }) {
  const v = (value || "").toLowerCase();
  const isPreset = COLOR_CHOICES.some((c) => c.toLowerCase() === v);
  const inputRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return undefined;
    const handler = (e) => onChangeRef.current(e.target.value.toUpperCase());
    el.addEventListener("change", handler);
    return () => el.removeEventListener("change", handler);
  }, []);
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      {COLOR_CHOICES.map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          aria-label={c}
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            background: c,
            border: v === c.toLowerCase() ? "3px solid #1E2A38" : "1px solid rgba(0,0,0,0.12)",
            cursor: "pointer",
            padding: 0,
          }}
        />
      ))}
      <label
        title="Eigen kleur"
        style={{
          position: "relative",
          width: 28,
          height: 28,
          borderRadius: 999,
          overflow: "hidden",
          cursor: "pointer",
          background: !isPreset && v ? value : "conic-gradient(#E0457B, #F5A623, #8BC34A, #14A3A3, #3F51B5, #E0457B)",
          border: !isPreset && v ? "3px solid #1E2A38" : "1px solid rgba(0,0,0,0.12)",
          boxSizing: "border-box",
        }}
      >
        <input
          ref={inputRef}
          type="color"
          defaultValue={/^#[0-9a-f]{6}$/i.test(value || "") ? value : "#00539B"}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }}
        />
      </label>
    </div>
  );
}

function colorFor(store, customColors) {
  return (customColors && customColors[store]) || STORE_COLORS[store] || { bg: "#0F2A4A", text: "#FFFFFF" };
}

const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

function encodeCode128B(text) {
  const START_B = 104;
  const values = [START_B];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    values.push(code >= 32 && code <= 126 ? code - 32 : 0);
  }
  let checksum = values[0];
  for (let i = 1; i < values.length; i++) checksum += values[i] * i;
  checksum %= 103;
  values.push(checksum);
  values.push(106);
  return values;
}

function Barcode128({ value, height = 42 }) {
  const text = String(value || "").trim();
  if (!text) return null;
  const widthDigits = encodeCode128B(text)
    .map((v) => CODE128_PATTERNS[v])
    .join("")
    .split("")
    .map(Number);
  let x = 0;
  let isBar = true;
  const bars = [];
  widthDigits.forEach((w) => {
    if (isBar) bars.push({ x, w });
    x += w;
    isBar = !isBar;
  });
  return (
    <svg viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" style={{ width: "100%", height, display: "block" }}>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={40} fill={THEME.text} />
      ))}
    </svg>
  );
}

function dayLabel(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((d - today) / 86400000);
  if (diffDays === 0) return "Vandaag";
  if (diffDays === 1) return "Morgen";
  const weekdays = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
  const months = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  return `${weekdays[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
}

const WEEKDAYS_SHORT = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const MONTHS_FULL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

function pad2(n) {
  return n < 10 ? "0" + n : "" + n;
}
function toISO(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function fromISO(s) {
  return new Date(s + "T00:00:00");
}
function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function startOfWeek(d) {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(d, diff);
}
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function monthGrid(d) {
  const gridStart = startOfWeek(startOfMonth(d));
  const weeks = [];
  let cur = gridStart;
  for (let w = 0; w < 6; w++) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push(cur);
      cur = addDays(cur, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

const BIRTHDAY_COLOR = { bg: "#C98A1E", text: "#FFFFFF" };
const HOLIDAY_COLOR = { bg: "#3E7FC1", text: "#FFFFFF" };
const MEAL_ACCENT = "#C97A22";
const WEEKDAY_NAMES = ["Zondag", "Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag"];
const WEEK_ORDER = ["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"];

function todayWeekdayName() {
  return WEEKDAY_NAMES[new Date().getDay()];
}

function colorForEvent(e) {
  if (e.isBirthday) return BIRTHDAY_COLOR;
  if (e.isHoliday) return HOLIDAY_COLOR;
  return OWNER_COLORS[e.owner] || OWNER_COLORS.Samen;
}

function birthdayEventsFor(iso, birthdays) {
  const d = fromISO(iso);
  const day = d.getDate();
  const month = d.getMonth() + 1;
  return (birthdays || [])
    .filter((b) => b.day === day && b.month === month)
    .map((b) => ({
      id: `bday-${b.id}-${iso}`,
      birthdayId: b.id,
      title: b.year ? `${b.name} wordt ${d.getFullYear() - b.year}` : b.name,
      date: iso,
      allDay: true,
      owner: "Samen",
      isBirthday: true,
    }));
}

const REPEAT_LABELS = {
  week: "Wekelijks",
  "2week": "Elke 2 weken",
  "4week": "Elke 4 weken",
  month: "Maandelijks",
};

const STATUS_ORDER = ["te_doen", "bezig", "wacht", "klaar"];
const STATUS_META = {
  te_doen: { label: "Te doen", color: THEME.textFaint },
  bezig: { label: "Bezig", color: "#2E86DE" },
  wacht: { label: "Wacht op iemand", color: "#E08A2C" },
  klaar: { label: "Klaar", color: "#2B7A4B" },
};

function getTodoStatus(t) {
  return t.status || (t.done ? "klaar" : "te_doen");
}

const PREGNANCY_SELF_TASKS = [
  { week: 11, title: "Inschrijven bij verloskundige voor controle na de bevalling" },
  { week: 11, title: "Inschrijven bij een kraamzorgorganisatie" },
  { week: 11, title: "Zwangerschapsverklaring laten uitprinten" },
  { week: 16, title: "Erkenning baby regelen (indien niet getrouwd)" },
  { week: 19, title: "Inschrijven voor een zwangerschapscursus" },
  { week: 24, title: "Kraamzorgpakket kopen of bestellen bij je zorgverzekering" },
  { week: 27, title: "Informatieavond van het ziekenhuis bezoeken" },
  { week: 31, title: "Baby meeverzekeren op je zorgverzekering" },
  { week: 34, title: "Bedverhogers regelen bij de thuiszorgwinkel" },
];

const PREGNANCY_START = "2026-08-08";

const PREGNANCY_WEEK_INFO = {
  4: "De bevruchte eicel heeft zich ingenesteld in de baarmoeder. Er vormt zich een kluitje cellen dat de basis legt voor het embryo en de placenta.",
  5: "Het hartje begint te kloppen en de eerste aanleg van hersenen en ruggenmerg ontstaat. Het embryo is nog maar enkele millimeters groot.",
  6: "Het hartje klopt regelmatig en de aanleg van armen en benen verschijnt als kleine knopjes. Ook ogen en oren beginnen zich te vormen.",
  7: "De hersenen groeien snel en het gezicht krijgt vorm met neusgaatjes en oogjes. Handen en voeten worden zichtbaar als kleine plaatjes.",
  8: "Vingers en tenen beginnen zich af te tekenen en de organen groeien verder. Het embryo is ongeveer zo groot als een framboos.",
  9: "De staart is verdwenen en de baby heeft nu een herkenbare vorm met armen, benen, ellebogen en oogleden. De belangrijkste organen zijn aangelegd en gaan groeien.",
  10: "Vanaf nu heet je baby een foetus. Nagels, tandknopjes en haarzakjes ontstaan en de baby maakt al kleine bewegingen, ook al voel je die nog niet.",
  11: "De baby is ongeveer 4 cm en de vingers en tenen zijn los van elkaar. De nieren beginnen te werken en de baby kan al bewegen en rekken.",
  12: "De reflexen komen op gang: de baby kan vuistjes maken en zijn mond openen. De organen zijn grotendeels aangelegd en gaan nu vooral rijpen.",
  13: "De stembanden ontstaan en de baby krijgt unieke vingerafdrukken. Het hoofd is nog groot ten opzichte van het lijfje, dat nu sneller gaat groeien.",
  14: "De baby kan gezichtsuitdrukkingen maken, zoals fronsen en grimassen. De nek wordt sterker en het lijfje wordt steeds beter in verhouding.",
  15: "Er groeit fijn dons (lanugo) over het lijfje en de botten worden harder. De baby voelt licht en kan al op licht reageren, ook al zijn de ogen nog dicht.",
  16: "De baby is ongeveer 11 cm en maakt veel bewegingen. De oogspieren en oren ontwikkelen zich en het skelet wordt verder verbeend.",
  17: "Het vet begint zich op te bouwen onder de huid en de baby slikt vruchtwater. De navelstreng wordt dikker en sterker.",
  18: "De baby kan gaan horen en reageert mogelijk op geluiden. Veel moeders voelen rond deze tijd de eerste bewegingen, als fladderingen.",
  19: "Er vormt zich een beschermend laagje op de huid, de vernix. De zintuigen ontwikkelen zich verder: horen, ruiken, proeven en zien.",
  20: "Halverwege de zwangerschap: de baby is ongeveer 25 cm en slaapt en wakker wordt in een eigen ritme. Je voelt de bewegingen steeds duidelijker.",
  21: "De baby maakt steeds duidelijkere bewegingen, zoals schoppen en draaien. Het spijsverteringsstelsel oefent met het opnemen van vruchtwater.",
  22: "De zintuigen worden gevoeliger, vooral de tastzin. De baby heeft wenkbrauwen en wimpers en kan met de handjes over het gezicht of de navelstreng strijken.",
  23: "De baby reageert op harde geluiden en herkent je stem steeds beter. De longen oefenen met ademhalingsbewegingen.",
  24: "De longen vormen steeds meer van de stof die ze later open houdt. De baby heeft nu een vast slaap- en waakritme en kan hikken, wat je als ritmisch tikken voelt.",
  25: "De baby wordt voller doordat er meer vet wordt aangemaakt. De huid wordt minder doorschijnend en het haar groeit verder.",
  26: "De ogen kunnen zich langzaam openen. De hersenen groeien snel en de baby reageert op licht dat door de buikwand komt.",
  27: "De baby slaapt en waakt in vaste patronen en kan dromen. De hersenen ontwikkelen zich snel en de longen rijpen verder.",
  28: "De baby opent en sluit de ogen en kan knipperen. Het bewegingspatroon wordt duidelijk herkenbaar; let op de bewegingen van je baby.",
  29: "De botten worden harder en de baby heeft veel calcium nodig. De spieren en longen worden sterker en de baby schopt flink.",
  30: "De baby is zo’n 40 cm en de hersenen groeien sterk. Het vet onder de huid neemt toe, waardoor de huid gladder wordt.",
  31: "De baby kan steeds beter zijn ogen bewegen en draait het hoofd. Alle vijf zintuigen werken nu, en de longen blijven rijpen.",
  32: "De nagels reiken tot de vingertoppen en de baby draait vaak met het hoofd naar beneden. Er is minder ruimte, dus bewegingen voelen anders aan.",
  33: "De botten zijn bijna volledig verhard, behalve de schedel die nog zacht blijft voor de bevalling. De baby krijgt antistoffen van jou mee.",
  34: "De longen zijn bijna rijp en de vernix wordt dikker. Veel baby’s liggen nu al met het hoofd naar beneden.",
  35: "De nieren zijn volledig ontwikkeld en de lever kan afvalstoffen verwerken. De baby heeft weinig ruimte en groeit vooral nog in gewicht.",
  36: "De baby is bijna klaar voor de geboorte en zakt vaak naar beneden in het bekken. De longen zijn grotendeels rijp en het zuigen is goed ontwikkeld.",
  37: "De baby wordt gezien als voldragen: alle organen kunnen zelfstandig functioneren. Het lijfje is mooi gevuld en de baby oefent met ademen en zuigen.",
  38: "De hersenen en longen rijpen nog steeds. De baby legt nog wat vet aan, wat helpt om na de geboorte warm te blijven.",
  39: "De baby is klaar voor de geboorte en wacht op het juiste moment. De placenta blijft antistoffen doorgeven aan de baby.",
  40: "De baby is voldragen en kan elk moment geboren worden. Ongeveer 50 cm lang en gemiddeld 3,5 kg, klaar om kennis te maken.",
};

function pregnancyWeekDate(startDate, week) {
  return toISO(addDays(fromISO(startDate), week * 7));
}

function pregnancyWeekDay(startDate) {
  const diffDays = Math.round((fromISO(toISO(new Date())) - fromISO(startDate)) / 86400000);
  if (diffDays < 0) return null;
  return { week: Math.floor(diffDays / 7), day: diffDays % 7 };
}

const INGREDIENT_UNITS = {
  g: "g", gr: "g", gram: "g", kg: "kg", kilo: "kg", ml: "ml", l: "l", liter: "l", dl: "dl", cl: "cl",
  el: "el", eetlepel: "el", eetlepels: "el", tl: "tl", theelepel: "tl", theelepels: "tl",
  stuk: "stuk", stuks: "stuks", st: "st", blik: "blik", blikje: "blik", bos: "bos", bosje: "bosje",
  teen: "teen", tenen: "tenen", teentje: "teentje", teentjes: "teentjes", snufje: "snufje", plak: "plak", plakken: "plakken", plakje: "plakje",
  pak: "pak", pakje: "pakje", zakje: "zakje", handje: "handje", bol: "bol", takje: "takje", takjes: "takjes",
  potje: "potje", pot: "pot", bakje: "bakje", scheut: "scheut", mespunt: "mespunt", cup: "cup", cups: "cups",
};
const FRACTIONS = { "½": "0,5", "¼": "0,25", "¾": "0,75", "⅓": "⅓", "⅔": "⅔" };

function ingredientKey(name) {
  return (name || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function parseIngredientLine(raw) {
  let line = (raw || "").replace(/^[\s\-–—•*·▢☐☑✓✔□●○▪►>]+/, "").trim();
  if (!line) return null;
  if (/^(ingredi[eë]nten|bereiding|voor\s+.*|benodigdheden|boodschappen)\s*:?\s*$/i.test(line)) return null;
  if (/:\s*$/.test(line)) return null;
  if (!/[a-zA-ZÀ-ÿ]/.test(line)) return null;
  line = line.replace(/[½¼¾⅓⅔]/g, (m) => " " + FRACTIONS[m] + " ").replace(/\s+/g, " ").trim();
  const m = line.match(/^(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?(?:\s+\d\/\d)?|\d\/\d|0,\d+)?\s*([a-zA-Zà-ÿ]+\.?)?\s*(.*)$/);
  let amount = "";
  let rest = line;
  if (m && m[1]) {
    const num = m[1].replace(/\s+/g, " ").trim();
    const unitWord = (m[2] || "").replace(/\.$/, "").toLowerCase();
    if (unitWord && INGREDIENT_UNITS[unitWord]) {
      amount = `${num} ${INGREDIENT_UNITS[unitWord]}`;
      rest = (m[3] || "").trim();
    } else {
      amount = num;
      rest = `${m[2] || ""} ${m[3] || ""}`.trim();
    }
  }
  rest = rest.replace(/^(van\s+(de|het|een)\s+|van\s+|de\s+|het\s+|een\s+)/i, "").trim();
  const comma = rest.indexOf(",");
  if (comma > 0) rest = rest.slice(0, comma).trim();
  rest = rest.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!rest) return null;
  rest = rest.charAt(0).toLowerCase() + rest.slice(1);
  return { text: rest, amount };
}

function parseIngredientBlock(textBlock) {
  return (textBlock || "")
    .split(/\r?\n/)
    .map(parseIngredientLine)
    .filter(Boolean);
}

function isItemActive(it, todayIso) {
  return !it.validFrom || it.validFrom <= todayIso;
}

function daysUntil(dateIso, todayIso) {
  return Math.round((fromISO(dateIso) - fromISO(todayIso)) / 86400000);
}

function recurringInstancesFor(iso, events) {
  const d = fromISO(iso);
  const result = [];
  (events || []).forEach((e) => {
    if (!e.repeat || e.repeat === "none" || e.date === iso) return;
    if ((e.excludedDates || []).includes(iso)) return;
    const anchor = fromISO(e.date);
    const diffDays = Math.round((d - anchor) / 86400000);
    if (diffDays < 0) return;
    let matches = false;
    if (e.repeat === "week") matches = diffDays % 7 === 0;
    else if (e.repeat === "2week") matches = diffDays % 14 === 0;
    else if (e.repeat === "4week") matches = diffDays % 28 === 0;
    else if (e.repeat === "month") matches = d.getDate() === anchor.getDate();
    if (matches) {
      result.push({ ...e, id: `${e.id}-${iso}`, date: iso, originalId: e.id, isRecurringInstance: true });
    }
  });
  return result;
}

function spanInstancesFor(iso, events) {
  const result = [];
  (events || []).forEach((e) => {
    if (!e.endDate || e.endDate === e.date || e.endDate < e.date) return;
    if (iso <= e.date || iso > e.endDate) return;
    result.push({ ...e, id: `${e.id}-span-${iso}`, date: iso, originalId: e.id, isSpanInstance: true });
  });
  return result;
}

function unfoldICS(text) {
  // Regels die beginnen met een spatie/tab horen bij de vorige regel (ICS line folding)
  return text.replace(/\r\n/g, "\n").split("\n").reduce((lines, line) => {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
    return lines;
  }, []);
}

function unescapeICSText(s) {
  return (s || "")
    .replace(/\\n/gi, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function parseICSDate(rawKey, rawValue) {
  const isDateOnly = rawKey.includes("VALUE=DATE") || (/^\d{8}$/.test(rawValue));
  const digits = rawValue.replace(/[TZ]/g, (m) => (m === "T" ? "T" : ""));
  const y = rawValue.slice(0, 4);
  const mo = rawValue.slice(4, 6);
  const d = rawValue.slice(6, 8);
  const date = `${y}-${mo}-${d}`;
  if (isDateOnly || rawValue.length <= 8) return { date, time: "", allDay: true };
  const hh = rawValue.slice(9, 11) || "00";
  const mm = rawValue.slice(11, 13) || "00";
  return { date, time: `${hh}:${mm}`, allDay: false };
}

function mapRRuleToRepeat(rrule) {
  if (!rrule) return "none";
  const freqMatch = rrule.match(/FREQ=([A-Z]+)/);
  const intervalMatch = rrule.match(/INTERVAL=(\d+)/);
  const freq = freqMatch ? freqMatch[1] : "";
  const interval = intervalMatch ? Number(intervalMatch[1]) : 1;
  if (freq === "WEEKLY") {
    if (interval === 1) return "week";
    if (interval === 2) return "2week";
    if (interval === 4) return "4week";
  }
  if (freq === "MONTHLY" && interval === 1) return "month";
  return "none";
}

function looksLikeBirthday(title, rrule) {
  const isYearly = /FREQ=YEARLY/.test(rrule || "");
  const titleMatch = /verjaardag|birthday/i.test(title || "");
  return isYearly || titleMatch;
}

function extractBirthdayName(title) {
  let t = (title || "").trim();
  t = t.replace(/[’']s\s+birthday$/i, "");
  t = t.replace(/^verjaardag\s+van\s+/i, "");
  t = t.replace(/\s*verjaardag$/i, "");
  t = t.replace(/\s*\(\d+(st|nd|rd|th)?\)\s*$/i, "");
  t = t.trim();
  return t || title;
}

function parseVCardBday(raw) {
  let s = (raw || "").trim().split(";")[0];
  let noYear = false;
  if (s.startsWith("--")) {
    noYear = true;
    s = s.slice(2);
  }
  s = s.replace(/-/g, "");
  if (noYear) {
    if (s.length < 4) return null;
    return { year: null, month: Number(s.slice(0, 2)), day: Number(s.slice(2, 4)) };
  }
  if (s.length < 8) return null;
  return { year: Number(s.slice(0, 4)), month: Number(s.slice(4, 6)), day: Number(s.slice(6, 8)) };
}

function parseVCard(text) {
  const lines = unfoldICS(text);
  const results = [];
  let current = null;
  for (const line of lines) {
    if (line.startsWith("BEGIN:VCARD")) {
      current = {};
      continue;
    }
    if (line.startsWith("END:VCARD")) {
      if (current && current.name && current.bday) {
        const y = current.bday.year;
        const dateY = y && y >= 1900 && y <= new Date().getFullYear() ? y : 1604;
        const date = `${dateY}-${pad2(current.bday.month)}-${pad2(current.bday.day)}`;
        results.push({
          title: current.name,
          date,
          time: "",
          endTime: "",
          allDay: true,
          notes: "",
          repeat: "none",
          isBirthdayLike: true,
          noYearKnown: !y,
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;
    const sepIndex = line.indexOf(":");
    if (sepIndex === -1) continue;
    const rawKey = line.slice(0, sepIndex);
    const rawValue = line.slice(sepIndex + 1);
    const key = rawKey.split(";")[0];
    if (key === "FN") current.name = unescapeICSText(rawValue);
    else if (key === "N" && !current.name) current.name = unescapeICSText(rawValue.split(";").filter(Boolean).reverse().join(" "));
    else if (key === "BDAY") current.bday = parseVCardBday(rawValue);
  }
  return results.filter((e) => e.date);
}

function parseICS(text) {
  const lines = unfoldICS(text);
  const events = [];
  let current = null;
  for (const line of lines) {
    if (line.startsWith("BEGIN:VEVENT")) {
      current = {};
      continue;
    }
    if (line.startsWith("END:VEVENT")) {
      if (current && current.title) {
        events.push({
          title: current.title,
          date: current.date || "",
          time: current.allDay ? "" : current.time || "",
          endTime: current.allDay ? "" : current.endTime || "",
          allDay: !!current.allDay,
          notes: current.notes || "",
          repeat: mapRRuleToRepeat(current.rrule),
          isBirthdayLike: looksLikeBirthday(current.title, current.rrule),
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;
    const sepIndex = line.indexOf(":");
    if (sepIndex === -1) continue;
    const rawKey = line.slice(0, sepIndex);
    const rawValue = line.slice(sepIndex + 1);
    const key = rawKey.split(";")[0];
    if (key === "SUMMARY") current.title = unescapeICSText(rawValue);
    else if (key === "DESCRIPTION") current.notes = unescapeICSText(rawValue);
    else if (key === "DTSTART") {
      const parsed = parseICSDate(rawKey, rawValue);
      current.date = parsed.date;
      current.time = parsed.time;
      current.allDay = parsed.allDay;
    } else if (key === "DTEND") {
      const parsed = parseICSDate(rawKey, rawValue);
      current.endTime = parsed.time;
    } else if (key === "RRULE") {
      current.rrule = rawValue;
    }
  }
  return events.filter((e) => e.date);
}

function EventRow({ e, onRemove, onEdit, onEditBirthday, onRequestRemove }) {
  const c = colorForEvent(e);
  const ownerColor = OWNER_COLORS[e.owner] || OWNER_COLORS.Samen;
  return (
    <div
      onClick={() => (e.isBirthday ? onEditBirthday && onEditBirthday(e.birthdayId) : onEdit(e))}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        background: e.isBirthday ? "#FFF9EC" : "#fff",
        borderRadius: 12,
        padding: "12px 12px",
        border: `1px solid ${THEME.border}`,
        borderLeft: `5px solid ${c.bg}`,
        cursor: "pointer",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FONT_BODY, fontSize: 15, color: THEME.text, fontWeight: 500 }}>{e.title}</div>
        <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginTop: 2 }}>
          {e.isBirthday ? "Verjaardag · " : e.isHoliday ? "Feestdag · " : e.allDay ? "Hele dag · " : e.time ? `${e.time}${e.endTime ? `–${e.endTime}` : ""} · ` : ""}
          {e.endDate && e.endDate !== e.date ? `t/m ${dayLabel(e.endDate)}` : ""}
          {e.repeat && e.repeat !== "none" ? ` · ${REPEAT_LABELS[e.repeat]}` : ""}
        </div>
        {e.location && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(ev) => ev.stopPropagation()}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontFamily: FONT_BODY,
              fontSize: 12,
              color: THEME.textMuted,
              marginTop: 3,
              textDecoration: "none",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            <MapPin size={12} style={{ flexShrink: 0 }} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", textDecoration: "underline" }}>{e.location}</span>
          </a>
        )}
        {e.notes && (
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: 12,
              color: "#B0B8C1",
              marginTop: 3,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {e.notes}
          </div>
        )}
      </div>
      {!e.isBirthday && (
        <span
          style={{
            flexShrink: 0,
            background: ownerColor.bg,
            color: "#FFFFFF",
            borderRadius: 999,
            fontFamily: FONT_BODY,
            fontSize: 10,
            fontWeight: 700,
            padding: "4px 9px",
            whiteSpace: "nowrap",
          }}
        >
          {e.owner}
        </span>
      )}
      {!e.isBirthday && (
        <button
          onClick={(ev) => {
            ev.stopPropagation();
            if (e.isRecurringInstance || e.isSpanInstance) {
              onEdit(e);
            } else if (onRequestRemove) {
              onRequestRemove(e);
            } else {
              onRemove(e.id);
            }
          }}
          style={{ background: "none", border: "none", color: "#C7CFD8", cursor: "pointer", padding: 4, flexShrink: 0 }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad2(i));
const MINUTES_5 = Array.from({ length: 12 }, (_, i) => pad2(i * 5));

const MONTHS_SHORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

function formatDateShort(iso) {
  if (!iso) return "";
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function DateField({ value, onChange, placeholder, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(value, onChange)}
      style={{
        ...inputStyle,
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        cursor: "pointer",
        textAlign: "left",
        boxSizing: "border-box",
      }}
    >
      <span style={{ color: value ? THEME.text : THEME.textFaint, fontFamily: FONT_BODY, fontSize: 14 }}>
        {value ? formatDateShort(value) : placeholder || "Kies een datum"}
      </span>
      <Calendar size={14} color={THEME.textFaint} style={{ flexShrink: 0 }} />
    </button>
  );
}

function TimeSelect({ value, onChange, placeholder }) {
  const [h, m] = (value || "").split(":");
  const selectStyle = {
    fontFamily: FONT_BODY,
    fontSize: 14,
    padding: "10px 6px",
    borderRadius: 10,
    border: `1px solid ${THEME.borderStrong}`,
    outline: "none",
    background: "#fff",
    flex: 1,
    minWidth: 0,
    boxSizing: "border-box",
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <select value={h || ""} onChange={(e) => onChange(`${e.target.value}:${m || "00"}`)} style={selectStyle}>
        <option value="" disabled>
          uu
        </option>
        {HOURS.map((hh) => (
          <option key={hh} value={hh}>
            {hh}
          </option>
        ))}
      </select>
      <span style={{ color: THEME.textMuted, fontFamily: FONT_BODY }}>:</span>
      <select value={m || ""} onChange={(e) => onChange(`${h || "00"}:${e.target.value}`)} style={selectStyle}>
        <option value="" disabled>
          mm
        </option>
        {MINUTES_5.map((mm) => (
          <option key={mm} value={mm}>
            {mm}
          </option>
        ))}
      </select>
      {value && (
        <button
          onClick={() => onChange("")}
          style={{ background: "none", border: "none", color: "#C7CFD8", cursor: "pointer", padding: 2, flexShrink: 0 }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function SortableRow({ id, disabled, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : "auto",
    position: "relative",
  };
  return (
    <div ref={setNodeRef} style={style}>
      {children({ attributes, listeners })}
    </div>
  );
}

function QtyStepper({ qty, onChange, size = "sm" }) {
  const dim = size === "sm" ? 22 : 30;
  const fontSize = size === "sm" ? 13 : 15;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
      <button
        onClick={(ev) => {
          ev.stopPropagation();
          onChange(-1);
        }}
        disabled={qty <= 1}
        style={{
          width: dim,
          height: dim,
          borderRadius: 6,
          border: `1px solid ${THEME.borderStrong}`,
          background: "#fff",
          color: qty <= 1 ? THEME.borderStrong : THEME.textMuted,
          fontFamily: FONT_BODY,
          fontWeight: 700,
          cursor: qty <= 1 ? "default" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
        }}
      >
        −
      </button>
      <span style={{ fontFamily: FONT_BODY, fontSize, fontWeight: 700, color: "#1E2A38", minWidth: 14, textAlign: "center" }}>
        {qty}×
      </span>
      <button
        onClick={(ev) => {
          ev.stopPropagation();
          onChange(1);
        }}
        style={{
          width: dim,
          height: dim,
          borderRadius: 6,
          border: `1px solid ${THEME.borderStrong}`,
          background: "#fff",
          color: THEME.textMuted,
          fontFamily: FONT_BODY,
          fontWeight: 700,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
        }}
      >
        +
      </button>
    </div>
  );
}

function AllDayChip({ e, onEdit, onEditBirthday }) {
  const c = colorForEvent(e);
  return (
    <div
      onClick={() => (e.isBirthday ? onEditBirthday && onEditBirthday(e.birthdayId) : onEdit(e))}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        background: c.bg,
        color: "#fff",
        borderRadius: 8,
        padding: "6px 10px",
        cursor: "pointer",
      }}
    >
      <span
        style={{
          fontFamily: FONT_BODY,
          fontSize: 12,
          fontWeight: 600,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          flex: 1,
          minWidth: 0,
        }}
      >
        {e.title}
      </span>
      {e.endDate && e.endDate !== e.date && (
        <span style={{ fontFamily: FONT_BODY, fontSize: 11, opacity: 0.85, flexShrink: 0 }}>
          t/m {dayLabel(e.endDate)}
        </span>
      )}
    </div>
  );
}

function DayList({ dateISO, items, onRemove, onEdit, onEditBirthday, onRequestRemove }) {
  const allDayItems = items.filter((e) => e.isBirthday || e.allDay);
  const timedItems = items.filter((e) => !e.isBirthday && !e.allDay);
  return (
    <div>
      <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 8, textTransform: "uppercase" }}>
        {dayLabel(dateISO)}
      </div>
      {items.length === 0 ? (
        <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "12px 2px" }}>Geen afspraken.</div>
      ) : (
        <>
          {allDayItems.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: timedItems.length > 0 ? 8 : 0 }}>
              {allDayItems.map((e) => (
                <AllDayChip key={e.id} e={e} onEdit={onEdit} onEditBirthday={onEditBirthday} />
              ))}
            </div>
          )}
          {timedItems.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {timedItems.map((e) => (
                <EventRow key={e.id} e={e} onRemove={onRemove} onEdit={onEdit} onEditBirthday={onEditBirthday} onRequestRemove={onRequestRemove} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function shade(hex, percent) {
  const num = parseInt(hex.slice(1), 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return "#" + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
}

export default function HuishoudApp() {
  const [tab, setTab] = useState("home");
  const [pregnancyOpen, setPregnancyOpen] = useState(false);
  const [pregnancyViewWeek, setPregnancyViewWeek] = useState(null);
  const [user, setUser] = useState(null);
  const [data, setData] = useState({ stores: DEFAULT_STORES, lists: {}, cards: [], events: [], birthdays: [], todos: [], storeColors: {}, favorites: {}, favoriteLocations: [], meals: [], weekPlan: {}, pregnancy: { startDate: "" } });
  const [activeStore, setActiveStore] = useState(() => {
    try {
      return localStorage.getItem("homepilot-active-store") || DEFAULT_STORES[0];
    } catch (e) {
      return DEFAULT_STORES[0];
    }
  });
  useEffect(() => {
    try {
      if (activeStore) localStorage.setItem("homepilot-active-store", activeStore);
    } catch (e) {}
  }, [activeStore]);

  const [loading, setLoading] = useState(true);
  const storeChipRefs = useRef({});
  useEffect(() => {
    if (tab !== "boodschappen") return undefined;
    const t = setTimeout(() => {
      const el = storeChipRefs.current[activeStore];
      if (el && el.scrollIntoView) el.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }, 50);
    return () => clearTimeout(t);
  }, [activeStore, tab, loading, data.stores.length]);
  const [newItem, setNewItem] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteRows, setPasteRows] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [itemDraft, setItemDraft] = useState({ text: "", validFrom: "", validTo: "", qty: 1 });
  const [showAddStore, setShowAddStore] = useState(false);
  const [storeToDelete, setStoreToDelete] = useState(null);
  const [showAddCard, setShowAddCard] = useState(false);
  const [newStoreName, setNewStoreName] = useState("");
  const [newStoreColor, setNewStoreColor] = useState(STORE_COLOR_PALETTE[0]);
  const [colorEditStore, setColorEditStore] = useState(null);
  const [colorEditCardId, setColorEditCardId] = useState(null);
  const [newCard, setNewCard] = useState({ store: "", number: "", color: CARD_COLORS[0] });
  const [openCardId, setOpenCardId] = useState(null);
  const [showAddTodo, setShowAddTodo] = useState(false);
  const [newTodo, setNewTodo] = useState({ title: "", date: "", time: "", owner: "Samen", status: "te_doen", pickedUpBy: "" });
  const [editingTodoId, setEditingTodoId] = useState(null);

  const theme = OWNER_COLORS[user] || OWNER_COLORS.Emile;
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [eventFormType, setEventFormType] = useState("afspraak");
  const [agendaFilter, setAgendaFilter] = useState("Alles");
  const [newEvent, setNewEvent] = useState({ title: "", date: "", endDate: "", time: "", endTime: "", allDay: false, location: "", notes: "", owner: "Samen", repeat: "none" });
  const [editingId, setEditingId] = useState(null);
  const [deleteTargetDate, setDeleteTargetDate] = useState("");
  const [showSaveLocation, setShowSaveLocation] = useState(false);
  const [newLocationLabel, setNewLocationLabel] = useState("");

  const [mealView, setMealView] = useState("list");
  const [activeMeal, setActiveMeal] = useState(null);
  const [mealChecked, setMealChecked] = useState({});
  const [newMealDraft, setNewMealDraft] = useState({ name: "", ingredients: [] });
  const [draftIngredient, setDraftIngredient] = useState({ text: "", amount: "", store: "", stock: false });
  const [editingMealId, setEditingMealId] = useState(null);
  const [mealConfirmedInfo, setMealConfirmedInfo] = useState(null);
  const [pickingDay, setPickingDay] = useState(null);
  const [confirmRemoveEvent, setConfirmRemoveEvent] = useState(null);
  const [datePicker, setDatePicker] = useState(null);
  const [datePickerCursor, setDatePickerCursor] = useState(new Date());

  const openDatePicker = (value, onChange) => {
    setDatePicker({ value, onChange });
    setDatePickerCursor(value ? fromISO(value) : new Date());
  };
  const closeDatePicker = () => setDatePicker(null);
  const [confirmDeleteChoice, setConfirmDeleteChoice] = useState(false);
  const [newBirthday, setNewBirthday] = useState({ name: "", day: "", month: "", year: "" });
  const [editingBirthdayId, setEditingBirthdayId] = useState(null);
  const [agendaView, setAgendaView] = useState("week");
  const [cursorDate, setCursorDate] = useState(toISO(new Date()));
  const [showImport, setShowImport] = useState(false);
  const [importParsed, setImportParsed] = useState([]);
  const [importSelected, setImportSelected] = useState({});
  const [importAsType, setImportAsType] = useState({});
  const [importMode, setImportMode] = useState("file");
  const [importOwner, setImportOwner] = useState("Samen");
  const [importFileName, setImportFileName] = useState("");
  const fileInputRef = useRef(null);
  const [selectedDay, setSelectedDay] = useState(toISO(new Date()));

  const lastSyncRef = useRef(null);
  const dragSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const [syncStatus, setSyncStatus] = useState("ok");
  const [syncErrorDetail, setSyncErrorDetail] = useState("");

  const [session, setSession] = useState(undefined);
  const [pwInput, setPwInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const keepSame = (next) => (prev) => (prev && next && prev.user?.id === next.user?.id ? prev : next);
    supabase.auth.getSession().then(({ data }) => setSession(keepSame(data.session)));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(keepSame(s)));
    return () => listener.subscription.unsubscribe();
  }, []);

  const handleLogin = async () => {
    setAuthLoading(true);
    setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({ email: HOUSEHOLD_EMAIL, password: pwInput });
    if (error) setAuthError("Wachtwoord onjuist.");
    setAuthLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    try {
      localStorage.removeItem("homepilot-current-user");
    } catch (e) {}
  };

  useEffect(() => {
    if (!session) return;
    try {
      const name = localStorage.getItem("homepilot-current-user");
      if (name) {
        setUser(name);
        setNewEvent((e) => ({ ...e, owner: name }));
      }
    } catch (e) {}

    (async () => {
      try {
        const row = await fetchHousehold();
        if (row) {
          const parsed = row.data || {};
          const merged = { stores: DEFAULT_STORES, lists: {}, cards: [], events: [], birthdays: [], todos: [], storeColors: {}, favorites: {}, favoriteLocations: [], meals: [], weekPlan: {}, pregnancy: {}, ingredientStores: {}, ...parsed };
          if (!merged.pregnancy?.tasksSeeded) {
            merged.pregnancy = { ...merged.pregnancy, startDate: PREGNANCY_START, tasksSeeded: true };
            const existingTitles = new Set((merged.todos || []).filter((t) => t.fromPregnancy).map((t) => t.title));
            const seedTasks = PREGNANCY_SELF_TASKS.filter((t) => !existingTitles.has(t.title)).map((t) => ({
              id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
              title: t.title,
              date: pregnancyWeekDate(PREGNANCY_START, t.week),
              time: "",
              owner: "Samen",
              status: "te_doen",
              pickedUpBy: "",
              fromPregnancy: true,
            }));
            merged.todos = [...(merged.todos || []), ...seedTasks];
            setData(merged);
            if (merged.stores?.length) setActiveStore((cur) => (merged.stores.includes(cur) ? cur : merged.stores[0]));
            const pushed = await pushHousehold(merged);
            if (pushed) lastSyncRef.current = pushed.updated_at;
          } else {
            setData(merged);
            if (merged.stores?.length) setActiveStore((cur) => (merged.stores.includes(cur) ? cur : merged.stores[0]));
            lastSyncRef.current = row.updated_at;
          }
          setSyncStatus("ok");
        } else {
          setSyncStatus("error");
          setSyncErrorDetail("Geen rij gevonden met id 'homepilot' in de household-tabel.");
        }
      } catch (e) {
        console.error("Supabase laden mislukt", e);
        setSyncStatus("error");
        setSyncErrorDetail(String(e && e.message ? e.message : e));
      }
      setLoading(false);
    })();
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const channel = supabase
      .channel("household-changes")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "household", filter: `id=eq.${HOUSEHOLD_ID}` },
        (payload) => {
          const row = payload.new;
          if (!row || row.updated_at === lastSyncRef.current) return;
          const parsed = row.data || {};
          setData({ stores: DEFAULT_STORES, lists: {}, cards: [], events: [], birthdays: [], todos: [], storeColors: {}, favorites: {}, favoriteLocations: [], meals: [], weekPlan: {}, pregnancy: { startDate: "" }, ...parsed });
          lastSyncRef.current = row.updated_at;
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setSyncStatus("ok");
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setSyncStatus("error");
          setSyncErrorDetail("Realtime-verbinding verbroken (" + status + ").");
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session]);

  const save = useCallback(async (next) => {
    setData(next);
    try {
      const row = await pushHousehold(next);
      if (row) lastSyncRef.current = row.updated_at;
      setSyncStatus("ok");
    } catch (e) {
      console.error("Opslaan mislukt", e);
      setSyncStatus("error");
      setSyncErrorDetail(String(e && e.message ? e.message : e));
    }
  }, []);

  const chooseUser = async (name) => {
    setUser(name);
    setNewEvent((e) => ({ ...e, owner: name }));
    try {
      localStorage.setItem("homepilot-current-user", name);
    } catch (e) {}
  };

  const addItem = () => {
    if (!newItem.trim()) return;
    const list = data.lists[activeStore] || [];
    const item = { id: Date.now().toString(36), text: newItem.trim(), done: false, addedBy: user, qty: 1 };
    save({ ...data, lists: { ...data.lists, [activeStore]: [...list, item] } });
    setNewItem("");
  };

  const openPaste = () => {
    setPasteText("");
    setPasteRows(null);
    setPasteOpen(true);
  };

  const closePaste = () => {
    setPasteOpen(false);
    setPasteText("");
    setPasteRows(null);
  };

  const readPastedRecipe = () => {
    const parsed = parseIngredientBlock(pasteText);
    const memory = data.ingredientStores || {};
    const rows = parsed.map((r, i) => {
      const remembered = memory[ingredientKey(r.text)];
      const store = remembered && data.stores.includes(remembered) ? remembered : "";
      return { id: `p${i}`, text: r.text, amount: r.amount, store, remembered: !!store, checked: true };
    });
    setPasteRows(rows);
  };

  const updatePasteRow = (id, patch) => {
    setPasteRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const confirmPasteToGroceries = () => {
    if (!pasteRows) return;
    const toAdd = pasteRows.filter((r) => r.checked && r.store && r.text.trim());
    if (toAdd.length === 0) return;
    const nextLists = { ...data.lists };
    const nextMemory = { ...(data.ingredientStores || {}) };
    toAdd.forEach((r) => {
      const itemText = r.amount ? `${r.text.trim()} (${r.amount})` : r.text.trim();
      const list = nextLists[r.store] || [];
      const existing = list.find((it) => !it.done && it.text.toLowerCase() === itemText.toLowerCase());
      if (existing) {
        nextLists[r.store] = list.map((it) => (it.id === existing.id ? { ...it, qty: (it.qty || 1) + 1 } : it));
      } else {
        nextLists[r.store] = [...list, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: itemText, done: false, addedBy: user, qty: 1 }];
      }
      nextMemory[ingredientKey(r.text)] = r.store;
    });
    save({ ...data, lists: nextLists, ingredientStores: nextMemory });
    closePaste();
  };

  const toggleItem = (id) => {
    const list = (data.lists[activeStore] || []).map((it) =>
      it.id === id ? { ...it, done: !it.done } : it
    );
    save({ ...data, lists: { ...data.lists, [activeStore]: list } });
  };

  const removeItem = (id) => {
    const list = (data.lists[activeStore] || []).filter((it) => it.id !== id);
    save({ ...data, lists: { ...data.lists, [activeStore]: list } });
  };

  const updateItem = (store, id, patch) => {
    const list = (data.lists[store] || []).map((it) => (it.id === id ? { ...it, ...patch } : it));
    save({ ...data, lists: { ...data.lists, [store]: list } });
  };

  const changeQty = (store, id, delta) => {
    const list = data.lists[store] || [];
    const it = list.find((x) => x.id === id);
    if (!it) return;
    const next = Math.max(1, (it.qty || 1) + delta);
    updateItem(store, id, { qty: next });
  };

  const isFavorite = (store, text) =>
    (data.favorites?.[store] || []).some((f) => f.toLowerCase() === text.toLowerCase());

  const toggleFavorite = (store, text) => {
    const current = data.favorites?.[store] || [];
    const exists = current.some((f) => f.toLowerCase() === text.toLowerCase());
    const next = exists ? current.filter((f) => f.toLowerCase() !== text.toLowerCase()) : [...current, text];
    save({ ...data, favorites: { ...data.favorites, [store]: next } });
  };

  const removeFavorite = (store, text) => {
    const current = data.favorites?.[store] || [];
    save({ ...data, favorites: { ...data.favorites, [store]: current.filter((f) => f !== text) } });
  };

  const addFromFavorite = (store, text) => {
    const list = data.lists[store] || [];
    const existing = list.find((it) => !it.done && it.text.toLowerCase() === text.toLowerCase());
    let nextList;
    if (existing) {
      nextList = list.map((it) => (it.id === existing.id ? { ...it, qty: (it.qty || 1) + 1 } : it));
    } else {
      nextList = [...list, { id: Date.now().toString(36), text, done: false, addedBy: user, qty: 1 }];
    }
    save({ ...data, lists: { ...data.lists, [store]: nextList } });
  };

  const handleItemDragEnd = (store) => (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const list = data.lists[store] || [];
    const oldIndex = list.findIndex((it) => it.id === active.id);
    const newIndex = list.findIndex((it) => it.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(list, oldIndex, newIndex);
    save({ ...data, lists: { ...data.lists, [store]: reordered } });
  };

  const openMealAdd = () => {
    setEditingMealId(null);
    setNewMealDraft({ name: "", ingredients: [] });
    setDraftIngredient({ text: "", amount: "", store: data.stores[0] || "", stock: false });
    setMealView("add");
  };

  const openMealEdit = (meal) => {
    setEditingMealId(meal.id);
    setNewMealDraft({ name: meal.name, ingredients: meal.ingredients.map((i) => ({ ...i })) });
    setDraftIngredient({ text: "", amount: "", store: data.stores[0] || "", stock: false });
    setMealView("add");
  };

  const addIngredientToMealDraft = () => {
    if (!draftIngredient.text.trim()) return;
    setNewMealDraft((m) => ({
      ...m,
      ingredients: [
        ...m.ingredients,
        {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          text: draftIngredient.text.trim(),
          amount: draftIngredient.amount.trim(),
          store: draftIngredient.store || "",
          stock: draftIngredient.stock,
        },
      ],
    }));
    setDraftIngredient({ text: "", amount: "", store: draftIngredient.store, stock: false });
  };

  const removeIngredientFromMealDraft = (id) => {
    setNewMealDraft((m) => ({ ...m, ingredients: m.ingredients.filter((i) => i.id !== id) }));
  };

  const saveMealDraft = () => {
    if (!newMealDraft.name.trim() || newMealDraft.ingredients.length === 0) return;
    if (editingMealId) {
      const meals = (data.meals || []).map((m) =>
        m.id === editingMealId ? { ...m, name: newMealDraft.name.trim(), ingredients: newMealDraft.ingredients } : m
      );
      save({ ...data, meals });
    } else {
      const meal = { id: Date.now().toString(36), name: newMealDraft.name.trim(), ingredients: newMealDraft.ingredients };
      save({ ...data, meals: [...(data.meals || []), meal] });
    }
    setEditingMealId(null);
    setMealView("list");
  };

  const removeMeal = (id) => {
    save({
      ...data,
      meals: (data.meals || []).filter((m) => m.id !== id),
      weekPlan: Object.fromEntries(Object.entries(data.weekPlan || {}).filter(([, mealId]) => mealId !== id)),
    });
    if (editingMealId === id) {
      setEditingMealId(null);
      setMealView("list");
    }
  };

  const openMealReview = (meal) => {
    setActiveMeal(meal);
    const initial = {};
    meal.ingredients.forEach((ing) => {
      initial[ing.id] = !ing.stock;
    });
    setMealChecked(initial);
    setMealView("review");
  };

  const confirmMealToGroceries = () => {
    if (!activeMeal) return;
    const toAdd = activeMeal.ingredients.filter((ing) => mealChecked[ing.id] && ing.store);
    const skippedNoStore = activeMeal.ingredients.filter((ing) => mealChecked[ing.id] && !ing.store).length;
    if (toAdd.length === 0) {
      setMealView("list");
      return;
    }
    let nextLists = { ...data.lists };
    const byStore = {};
    toAdd.forEach((ing) => {
      const itemText = ing.amount ? `${ing.text} (${ing.amount})` : ing.text;
      const list = nextLists[ing.store] || [];
      const existing = list.find((it) => !it.done && it.text.toLowerCase() === itemText.toLowerCase());
      if (existing) {
        nextLists[ing.store] = list.map((it) => (it.id === existing.id ? { ...it, qty: (it.qty || 1) + 1 } : it));
      } else {
        nextLists[ing.store] = [...list, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: itemText, done: false, addedBy: user, qty: 1 }];
      }
      byStore[ing.store] = (byStore[ing.store] || 0) + 1;
    });
    const learned = { ...(data.ingredientStores || {}) };
    toAdd.forEach((ing) => {
      learned[ingredientKey(ing.text)] = ing.store;
    });
    save({ ...data, lists: nextLists, ingredientStores: learned });
    setMealConfirmedInfo({ count: toAdd.length, byStore, mealName: activeMeal.name, skipped: skippedNoStore });
    setMealView("confirmed");
  };

  const setWeekPlanDay = (day, mealId) => {
    save({ ...data, weekPlan: { ...data.weekPlan, [day]: mealId } });
    setMealView("weekmenu");
  };

  const clearWeekPlanDay = (day) => {
    const next = { ...data.weekPlan };
    delete next[day];
    save({ ...data, weekPlan: next });
  };

  const openEditItem = (store, it) => {
    setEditingItem({ store, id: it.id });
    setItemDraft({ text: it.text, validFrom: it.validFrom || "", validTo: it.validTo || "", qty: it.qty || 1 });
  };

  const closeEditItem = () => setEditingItem(null);

  const saveEditItem = () => {
    if (!editingItem || !itemDraft.text.trim()) return;
    updateItem(editingItem.store, editingItem.id, {
      text: itemDraft.text.trim(),
      validFrom: itemDraft.validFrom,
      validTo: itemDraft.validTo,
      qty: Math.max(1, Number(itemDraft.qty) || 1),
    });
    closeEditItem();
  };

  const clearDone = () => {
    const list = (data.lists[activeStore] || []).filter((it) => !it.done);
    save({ ...data, lists: { ...data.lists, [activeStore]: list } });
  };

  const addStore = () => {
    if (!newStoreName.trim() || data.stores.includes(newStoreName.trim())) return;
    const name = newStoreName.trim();
    const stores = [...data.stores, name];
    const storeColors = { ...data.storeColors, [name]: newStoreColor };
    save({ ...data, stores, storeColors });
    setActiveStore(name);
    setNewStoreName("");
    setNewStoreColor(STORE_COLOR_PALETTE[0]);
    setShowAddStore(false);
  };

  const removeStore = (store) => {
    const stores = data.stores.filter((s) => s !== store);
    const lists = { ...data.lists };
    delete lists[store];
    const storeColors = { ...data.storeColors };
    delete storeColors[store];
    save({ ...data, stores, lists, storeColors });
    if (activeStore === store) setActiveStore(stores[0] || "");
    setStoreToDelete(null);
  };

  const addCard = () => {
    if (!newCard.store.trim() || !newCard.number.trim()) return;
    const cards = [...data.cards, { id: Date.now().toString(36), ...newCard }];
    save({ ...data, cards });
    setNewCard({ store: "", number: "", color: CARD_COLORS[0] });
    setShowAddCard(false);
  };

  const setStoreColor = (store, hex) => {
    save({ ...data, storeColors: { ...data.storeColors, [store]: { bg: hex, text: readableTextOn(hex) } } });
  };

  const resetStoreColor = (store) => {
    const next = { ...data.storeColors };
    delete next[store];
    save({ ...data, storeColors: next });
  };

  const setCardColor = (id, hex) => {
    save({ ...data, cards: data.cards.map((c) => (c.id === id ? { ...c, color: hex } : c)) });
  };

  const removeCard = (id) => {
    save({ ...data, cards: data.cards.filter((c) => c.id !== id) });
    if (openCardId === id) setOpenCardId(null);
  };

  const openAddTodo = () => {
    setEditingTodoId(null);
    setNewTodo({ title: "", date: toISO(new Date()), time: "", owner: user, status: "te_doen", pickedUpBy: "" });
    setShowAddTodo(true);
  };

  const openEditTodo = (t) => {
    setEditingTodoId(t.id);
    setNewTodo({
      title: t.title || "",
      date: t.date || "",
      time: t.time || "",
      owner: t.owner || user,
      status: getTodoStatus(t),
      pickedUpBy: t.pickedUpBy || "",
    });
    setShowAddTodo(true);
  };

  const closeTodoForm = () => {
    setShowAddTodo(false);
    setEditingTodoId(null);
  };

  const saveTodo = () => {
    if (!newTodo.title.trim()) return;
    const cleaned = { ...newTodo, title: newTodo.title.trim() };
    delete cleaned.done;
    if (editingTodoId) {
      const todos = (data.todos || []).map((t) => (t.id === editingTodoId ? { ...t, ...cleaned } : t));
      save({ ...data, todos });
    } else {
      const todo = { id: Date.now().toString(36), ...cleaned };
      save({ ...data, todos: [...(data.todos || []), todo] });
    }
    closeTodoForm();
  };

  const cycleTodoStatus = (id) => {
    const todos = (data.todos || []).map((t) => {
      if (t.id !== id) return t;
      const current = getTodoStatus(t);
      const next = STATUS_ORDER[(STATUS_ORDER.indexOf(current) + 1) % STATUS_ORDER.length];
      const pickedUpBy = next === "bezig" && !t.pickedUpBy ? user : t.pickedUpBy;
      return { ...t, status: next, pickedUpBy, done: next === "klaar" };
    });
    save({ ...data, todos });
  };

  const removeTodo = (id) => {
    save({ ...data, todos: (data.todos || []).filter((t) => t.id !== id) });
    if (editingTodoId === id) closeTodoForm();
  };

  const clearDoneTodos = () => {
    save({ ...data, todos: (data.todos || []).filter((t) => getTodoStatus(t) !== "klaar") });
  };

  const addFavoriteLocation = (label, address) => {
    if (!label.trim() || !address.trim()) return;
    const current = data.favoriteLocations || [];
    const next = [...current.filter((f) => f.label.toLowerCase() !== label.trim().toLowerCase()), { id: Date.now().toString(36), label: label.trim(), address: address.trim() }];
    save({ ...data, favoriteLocations: next });
  };

  const removeFavoriteLocation = (id) => {
    save({ ...data, favoriteLocations: (data.favoriteLocations || []).filter((f) => f.id !== id) });
  };

  const saveEvent = () => {
    if (!newEvent.title.trim() || !newEvent.date) return;
    const cleaned = {
      ...newEvent,
      title: newEvent.title.trim(),
      endDate: newEvent.endDate && newEvent.endDate >= newEvent.date ? newEvent.endDate : "",
    };
    if (editingId) {
      const events = (data.events || []).map((e) => (e.id === editingId ? { ...e, ...cleaned } : e));
      save({ ...data, events });
    } else {
      const event = { id: Date.now().toString(36), ...cleaned };
      save({ ...data, events: [...(data.events || []), event] });
    }
    setNewEvent({ title: "", date: "", endDate: "", time: "", endTime: "", allDay: false, location: "", notes: "", owner: user, repeat: "none" });
    setEditingId(null);
    setShowAddEvent(false);
  };

  const removeEvent = (id) => {
    save({ ...data, events: (data.events || []).filter((e) => e.id !== id) });
    if (editingId === id) {
      setEditingId(null);
      setShowAddEvent(false);
      setConfirmDeleteChoice(false);
    }
  };

  const requestRemoveEvent = (e) => setConfirmRemoveEvent(e);

  const confirmRemoveNow = () => {
    if (!confirmRemoveEvent) return;
    removeEvent(confirmRemoveEvent.id);
    setConfirmRemoveEvent(null);
  };

  const removeEventOccurrence = (id, dateToExclude) => {
    const events = (data.events || []).map((e) => {
      if (e.id !== id) return e;
      const excludedDates = Array.from(new Set([...(e.excludedDates || []), dateToExclude]));
      return { ...e, excludedDates };
    });
    save({ ...data, events });
    setEditingId(null);
    setShowAddEvent(false);
    setConfirmDeleteChoice(false);
  };

  const saveBirthday = () => {
    if (!newBirthday.name.trim() || !newBirthday.day || !newBirthday.month) return;
    const cleaned = {
      name: newBirthday.name.trim(),
      day: Number(newBirthday.day),
      month: Number(newBirthday.month),
      year: newBirthday.year ? Number(newBirthday.year) : null,
    };
    if (editingBirthdayId) {
      const birthdays = (data.birthdays || []).map((b) => (b.id === editingBirthdayId ? { ...b, ...cleaned } : b));
      save({ ...data, birthdays });
    } else {
      const b = { id: Date.now().toString(36), ...cleaned };
      save({ ...data, birthdays: [...(data.birthdays || []), b] });
    }
    setNewBirthday({ name: "", day: "", month: "", year: "" });
    setEditingBirthdayId(null);
    setShowAddEvent(false);
  };

  const removeBirthday = (id) => {
    save({ ...data, birthdays: (data.birthdays || []).filter((b) => b.id !== id) });
    if (editingBirthdayId === id) {
      setEditingBirthdayId(null);
      setShowAddEvent(false);
    }
  };

  const openEditBirthday = (id) => {
    const b = (data.birthdays || []).find((x) => x.id === id);
    if (!b) return;
    setEventFormType("verjaardag");
    setEditingId(null);
    setEditingBirthdayId(b.id);
    setNewBirthday({ name: b.name, day: String(b.day), month: String(b.month), year: b.year ? String(b.year) : "" });
    setShowAddEvent(true);
  };

  const shiftCursor = (dir) => {
    const d = fromISO(cursorDate);
    let next;
    if (agendaView === "dag") next = addDays(d, dir);
    else if (agendaView === "week") next = addDays(d, dir * 7);
    else next = new Date(d.getFullYear(), d.getMonth() + dir, 1);
    const iso = toISO(next);
    setCursorDate(iso);
    if (agendaView !== "maand") setSelectedDay(iso);
  };

  const goToday = () => {
    const iso = toISO(new Date());
    setCursorDate(iso);
    setSelectedDay(iso);
  };

  const openAddEvent = (dateForForm) => {
    setEventFormType("afspraak");
    setEditingId(null);
    setEditingBirthdayId(null);
    setConfirmDeleteChoice(false);
    setNewEvent({ title: "", date: dateForForm || selectedDay, endDate: "", time: "", endTime: "", allDay: false, location: "", notes: "", owner: user, repeat: "none" });
    setNewBirthday({ name: "", day: "", month: "", year: "" });
    setShowAddEvent(true);
  };

  const openEditEvent = (clicked) => {
    const event =
      clicked.isRecurringInstance || clicked.isSpanInstance
        ? (data.events || []).find((e) => e.id === clicked.originalId) || clicked
        : clicked;
    setEventFormType("afspraak");
    setEditingBirthdayId(null);
    setEditingId(event.id);
    setDeleteTargetDate(clicked.date || event.date);
    setConfirmDeleteChoice(false);
    setNewEvent({
      title: event.title || "",
      date: event.date || "",
      endDate: event.endDate || "",
      time: event.time || "",
      endTime: event.endTime || "",
      allDay: !!event.allDay,
      location: event.location || "",
      notes: event.notes || "",
      owner: event.owner || user,
      repeat: event.repeat || "none",
    });
    setShowAddEvent(true);
  };

  const closeEventForm = () => {
    setShowAddEvent(false);
    setEditingId(null);
    setEditingBirthdayId(null);
    setConfirmDeleteChoice(false);
    setShowSaveLocation(false);
    setNewLocationLabel("");
  };

  const handleICSFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportOwner(user || "Samen");
    setImportMode("file");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        const isVCard = /BEGIN:VCARD/i.test(text) && !/BEGIN:VCALENDAR/i.test(text);
        const parsed = isVCard ? parseVCard(text) : parseICS(text);
        setImportParsed(parsed);
        const selected = {};
        const asType = {};
        parsed.forEach((ev, i) => {
          selected[i] = true;
          asType[i] = ev.isBirthdayLike ? "verjaardag" : "afspraak";
        });
        setImportSelected(selected);
        setImportAsType(asType);
        setShowImport(true);
      } catch (err) {
        console.error("ICS-import mislukt", err);
        alert("Kon dit .ics-bestand niet lezen. Controleer of het een geldig agenda-exportbestand is.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const confirmImport = () => {
    const toAddEvents = [];
    const toAddBirthdays = [];
    importParsed.forEach((ev, i) => {
      if (!importSelected[i]) return;
      if (importAsType[i] === "verjaardag") {
        const y = Number(ev.date.slice(0, 4));
        const m = Number(ev.date.slice(5, 7));
        const d = Number(ev.date.slice(8, 10));
        const plausibleYear = y >= 1900 && y <= new Date().getFullYear() && y !== 1604;
        toAddBirthdays.push({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          name: extractBirthdayName(ev.title),
          day: d,
          month: m,
          year: plausibleYear ? y : null,
        });
      } else {
        toAddEvents.push({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          title: ev.title,
          date: ev.date,
          time: ev.time,
          endTime: ev.endTime,
          allDay: ev.allDay,
          notes: ev.notes,
          repeat: ev.repeat,
          owner: importOwner,
          isHoliday: !!ev.isHoliday,
        });
      }
    });
    if (toAddEvents.length === 0 && toAddBirthdays.length === 0) {
      setShowImport(false);
      return;
    }
    save({
      ...data,
      events: [...(data.events || []), ...toAddEvents],
      birthdays: [...(data.birthdays || []), ...toAddBirthdays],
    });
    setShowImport(false);
    setImportParsed([]);
    setImportSelected({});
    setImportAsType({});
    setImportFileName("");
  };

  const cancelImport = () => {
    setShowImport(false);
    setImportParsed([]);
    setImportSelected({});
    setImportAsType({});
    setImportFileName("");
  };

  if (session === undefined) {
    return (
      <div
        style={{
          ...shell,
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(135deg, ${shade("#6B4E9C", -25)}, #6B4E9C)`,
        }}
      >
        <img
          src="/icons/icon-192.png"
          alt="HomePilot"
          style={{ width: 96, height: 96, borderRadius: 22, boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}
        />
        <Loader2 size={22} color="#fff" className="spin" style={{ marginTop: 22 }} />
        <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  if (!session) {
    return (
      <div style={{ ...shell, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, color: THEME.text, marginBottom: 4 }}>
          HomePilot
        </div>
        <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: THEME.textMuted, marginBottom: 24 }}>
          Voer het huishoud-wachtwoord in
        </div>
        <input
          type="password"
          value={pwInput}
          onChange={(e) => setPwInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !authLoading && handleLogin()}
          placeholder="Wachtwoord"
          autoFocus
          style={{ ...inputStyle, width: 240, textAlign: "center", fontSize: 16, marginBottom: 12 }}
        />
        {authError && (
          <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#C8272A", marginBottom: 12 }}>
            {authError}
          </div>
        )}
        <button
          onClick={handleLogin}
          disabled={authLoading || !pwInput}
          style={{
            ...smallBtn,
            background: THEME.text,
            width: 240,
            opacity: authLoading || !pwInput ? 0.6 : 1,
            cursor: authLoading || !pwInput ? "not-allowed" : "pointer",
          }}
        >
          {authLoading ? "Bezig..." : "Inloggen"}
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        style={{
          ...shell,
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(135deg, ${shade("#6B4E9C", -25)}, #6B4E9C)`,
        }}
      >
        <img
          src="/icons/icon-192.png"
          alt="HomePilot"
          style={{ width: 96, height: 96, borderRadius: 22, boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}
        />
        <Loader2 size={22} color="#fff" className="spin" style={{ marginTop: 22 }} />
        <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ ...shell, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 28, color: THEME.text, marginBottom: 4 }}>
          Wie ben jij?
        </div>
        <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: THEME.textMuted, marginBottom: 28 }}>
          Zodat we weten wie wat toevoegt
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {["Emile", "Emily"].map((name) => (
            <button
              key={name}
              onClick={() => chooseUser(name)}
              style={{
                fontFamily: FONT_BODY,
                fontWeight: 600,
                fontSize: 16,
                padding: "14px 28px",
                borderRadius: 14,
                border: "none",
                background: OWNER_COLORS[name].bg,
                color: "#fff",
                cursor: "pointer",
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const todayIso = toISO(new Date());
  const currentList = data.lists[activeStore] || [];
  const activeItems = currentList.filter((i) => !i.done && isItemActive(i, todayIso));
  const upcomingItems = currentList.filter((i) => !i.done && !isItemActive(i, todayIso));
  const openCount = activeItems.length;

  const filteredEvents = (data.events || []).filter(
    (e) => agendaFilter === "Alles" || e.owner === agendaFilter
  );
  const eventsByDate = {};
  filteredEvents.forEach((e) => {
    if ((e.excludedDates || []).includes(e.date)) return;
    (eventsByDate[e.date] = eventsByDate[e.date] || []).push(e);
  });
  Object.values(eventsByDate).forEach((list) =>
    list.sort((a, b) => (a.time || "").localeCompare(b.time || ""))
  );

  const getDayItems = (iso) => {
    const items = [
      ...birthdayEventsFor(iso, data.birthdays),
      ...(eventsByDate[iso] || []),
      ...recurringInstancesFor(iso, filteredEvents),
      ...spanInstancesFor(iso, filteredEvents),
    ];
    return items.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  };

  const cursorD = fromISO(cursorDate);
  let periodLabel = "";
  if (agendaView === "dag") {
    periodLabel = dayLabel(cursorDate);
  } else if (agendaView === "week") {
    const start = startOfWeek(cursorD);
    const end = addDays(start, 6);
    periodLabel =
      start.getMonth() === end.getMonth()
        ? `${start.getDate()} – ${end.getDate()} ${MONTHS_FULL[end.getMonth()]}`
        : `${start.getDate()} ${MONTHS_FULL[start.getMonth()].slice(0, 3)} – ${end.getDate()} ${MONTHS_FULL[end.getMonth()].slice(0, 3)}`;
  } else {
    periodLabel = `${MONTHS_FULL[cursorD.getMonth()]} ${cursorD.getFullYear()}`;
  }

  return (
    <div style={shell}>
      <div style={{ ...header, background: `linear-gradient(135deg, ${shade(theme.bg, -30)}, ${theme.bg})` }}>
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, color: "#fff", lineHeight: 1 }}>
            HomePilot
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "rgba(255,255,255,0.12)",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: 20,
              padding: "6px 12px",
              color: "#fff",
              fontFamily: FONT_BODY,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <User size={13} /> {user}
          </div>
          <button
            onClick={handleLogout}
            title="Uitloggen"
            style={{
              background: "rgba(255,255,255,0.12)",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: 20,
              width: 28,
              height: 28,
              color: "#fff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {syncStatus === "error" && (
        <div
          style={{
            background: "#FFF4F0",
            borderBottom: "1px solid #F3C9BC",
            padding: "4px 16px",
            fontFamily: FONT_BODY,
            fontSize: 11,
            color: "#8A3B1F",
            textAlign: "center",
          }}
        >
          Geen verbinding met de database.
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "16px 16px 90px" }}>
        {tab === "home" && (
          <>
            {(() => {
              const wd = pregnancyWeekDay(PREGNANCY_START);
              return (
                <>
                  <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 8, textTransform: "uppercase" }}>
                    Zwangerschap
                  </div>
                  <div
                    style={{
                      background: `${THEME.accentDeep}14`,
                      border: `1px solid ${THEME.accentDeep}44`,
                      borderRadius: 12,
                      marginBottom: 20,
                      overflow: "hidden",
                    }}
                  >
                    <button
                      onClick={() => {
                        setPregnancyViewWeek(wd ? wd.week : null);
                        setPregnancyOpen((o) => !o);
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        width: "100%",
                        background: "transparent",
                        border: "none",
                        padding: "12px 14px",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      <span
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 9,
                          background: THEME.accentDeep,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Baby size={16} color="#fff" />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: FONT_BODY, fontSize: 14, fontWeight: 700, color: THEME.text }}>
                          {wd ? `Week ${wd.week}+${wd.day}` : "Zwangerschap"}
                        </div>
                      </div>
                      <span style={{ color: THEME.textMuted, fontSize: 16, lineHeight: 1, transform: pregnancyOpen ? "rotate(90deg)" : "none" }}>›</span>
                    </button>
                    {pregnancyOpen && wd && (() => {
                      const viewWeek = pregnancyViewWeek == null ? wd.week : Math.min(pregnancyViewWeek, wd.week);
                      const info = PREGNANCY_WEEK_INFO[viewWeek];
                      const minWeek = Math.min(...Object.keys(PREGNANCY_WEEK_INFO).map(Number));
                      return (
                        <div style={{ padding: "0 14px 14px" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                            <button
                              onClick={() => setPregnancyViewWeek(viewWeek - 1)}
                              disabled={viewWeek <= minWeek}
                              style={{ ...navArrow, opacity: viewWeek <= minWeek ? 0.35 : 1, cursor: viewWeek <= minWeek ? "default" : "pointer" }}
                            >
                              ‹
                            </button>
                            <div style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: 700, color: THEME.text }}>
                              Week {viewWeek}
                            </div>
                            <button
                              onClick={() => setPregnancyViewWeek(viewWeek + 1)}
                              disabled={viewWeek >= wd.week}
                              style={{ ...navArrow, opacity: viewWeek >= wd.week ? 0.35 : 1, cursor: viewWeek >= wd.week ? "default" : "pointer" }}
                            >
                              ›
                            </button>
                          </div>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 14, lineHeight: 1.5, color: THEME.text }}>
                            {info || "Geen informatie voor deze week."}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </>
              );
            })()}

            {(() => {
              const todayMealId = (data.weekPlan || {})[todayWeekdayName()];
              const todayMeal = (data.meals || []).find((m) => m.id === todayMealId);
              if (!todayMeal) return null;
              return (
                <>
                  <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 8, textTransform: "uppercase" }}>
                    Vanavond eten
                  </div>
                  <button
                    onClick={() => {
                      setTab("eten");
                      setMealView("weekmenu");
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      width: "100%",
                      background: `${MEAL_ACCENT}14`,
                      border: `1px solid ${MEAL_ACCENT}55`,
                      borderRadius: 12,
                      padding: "12px 14px",
                      marginBottom: 20,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 9,
                        background: MEAL_ACCENT,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <UtensilsCrossed size={15} color="#fff" />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 14, fontWeight: 700, color: THEME.text }}>{todayMeal.name}</div>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted }}>Uit je weekmenu</div>
                    </div>
                  </button>
                </>
              );
            })()}

            <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 8, textTransform: "uppercase" }}>
              Boodschappen
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
              {data.stores.map((s) => {
                const storeItems = (data.lists[s] || []).filter((i) => !i.done && isItemActive(i, todayIso));
                const count = storeItems.length;
                const hasUrgent = storeItems.some((i) => i.validTo && daysUntil(i.validTo, todayIso) <= 2);
                const c = colorFor(s, data.storeColors);
                return (
                  <button
                    key={s}
                    onClick={() => {
                      setActiveStore(s);
                      setTab("boodschappen");
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: "#fff",
                      borderRadius: 12,
                      padding: "13px 14px",
                      border: `1px solid ${hasUrgent ? "#F3C9BC" : THEME.border}`,
                      borderLeft: `5px solid ${c.bg}`,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ fontFamily: FONT_BODY, fontSize: 15, color: "#1E2A38", fontWeight: 500 }}>
                      {hasUrgent ? "⚡ " : ""}
                      {s}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_BODY,
                        fontSize: 13,
                        fontWeight: 700,
                        color: count > 0 ? theme.bg : "#C7CFD8",
                      }}
                    >
                      {count > 0 ? `(${count})` : "—"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 8, textTransform: "uppercase" }}>
              Taken
            </div>
            {(() => {
              const openTodos = (data.todos || []).filter((t) => getTodoStatus(t) !== "klaar");
              const hasUrgentTodo = openTodos.some((t) => t.date && daysUntil(t.date, todayIso) <= 2);
              return (
                <button
                  onClick={() => setTab("taken")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    background: "#fff",
                    borderRadius: 12,
                    padding: "13px 14px",
                    border: `1px solid ${hasUrgentTodo ? "#F3C9BC" : THEME.border}`,
                    cursor: "pointer",
                    textAlign: "left",
                    marginBottom: 20,
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontSize: 15, color: "#1E2A38", fontWeight: 500 }}>
                    {hasUrgentTodo ? "⚡ " : ""}Openstaande taken
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_BODY,
                      fontSize: 13,
                      fontWeight: 700,
                      color: openTodos.length > 0 ? theme.bg : "#C7CFD8",
                    }}
                  >
                    {openTodos.length > 0 ? `(${openTodos.length})` : "—"}
                  </span>
                </button>
              );
            })()}

            {(() => {
              const upcomingTodos = (data.todos || [])
                .filter((t) => getTodoStatus(t) !== "klaar" && t.date && daysUntil(t.date, todayIso) >= 0 && daysUntil(t.date, todayIso) <= 3)
                .sort((a, b) => a.date.localeCompare(b.date));
              if (upcomingTodos.length === 0) return null;
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20, marginTop: -12 }}>
                  {upcomingTodos.map((t) => {
                    const status = getTodoStatus(t);
                    const meta = STATUS_META[status];
                    const daysLeft = daysUntil(t.date, todayIso);
                    const urgent = daysLeft <= 2;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setTab("taken")}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          background: "#fff",
                          borderRadius: 12,
                          padding: "12px 12px",
                          border: `1px solid ${urgent ? "#F3C9BC" : THEME.border}`,
                          borderLeft: `5px solid ${meta.color}`,
                          cursor: "pointer",
                          textAlign: "left",
                          width: "100%",
                        }}
                      >
                        <span style={{ fontFamily: FONT_BODY, fontSize: 14, color: "#1E2A38", fontWeight: 500, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {t.title}
                        </span>
                        <span style={{ fontFamily: FONT_BODY, fontSize: 12, color: urgent ? "#C8272A" : THEME.textMuted, flexShrink: 0 }}>
                          {daysLeft === 0 ? "Vandaag" : daysLeft === 1 ? "Morgen" : `over ${daysLeft} dagen`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 8, textTransform: "uppercase" }}>
              Vandaag
            </div>
            {(() => {
              const todayIso = toISO(new Date());
              const todaysItems = getDayItems(todayIso);
              if (todaysItems.length === 0) {
                return (
                  <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "4px 2px 0" }}>
                    Geen afspraken vandaag.
                  </div>
                );
              }
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {todaysItems.filter((e) => e.isBirthday || e.allDay).length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {todaysItems
                        .filter((e) => e.isBirthday || e.allDay)
                        .map((e) => (
                          <div
                            key={e.id}
                            onClick={() => {
                              setAgendaView("dag");
                              setCursorDate(todayIso);
                              setSelectedDay(todayIso);
                              setTab("agenda");
                            }}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              background: colorForEvent(e).bg,
                              color: "#fff",
                              borderRadius: 8,
                              padding: "6px 10px",
                              cursor: "pointer",
                            }}
                          >
                            <span
                              style={{
                                fontFamily: FONT_BODY,
                                fontSize: 12,
                                fontWeight: 600,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                flex: 1,
                                minWidth: 0,
                              }}
                            >
                              {e.title}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                  {todaysItems
                    .filter((e) => !e.isBirthday && !e.allDay)
                    .map((e) => (
                    <button
                      key={e.id}
                      onClick={() => {
                        setAgendaView("dag");
                        setCursorDate(todayIso);
                        setSelectedDay(todayIso);
                        setTab("agenda");
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        background: "#fff",
                        borderRadius: 12,
                        padding: "12px 12px",
                        border: `1px solid ${THEME.border}`,
                        borderLeft: `5px solid ${(OWNER_COLORS[e.owner] || OWNER_COLORS.Samen).bg}`,
                        cursor: "pointer",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: FONT_BODY, fontSize: 15, color: THEME.text, fontWeight: 500 }}>{e.title}</div>
                        <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginTop: 2 }}>
                          {e.time || "Hele dag"}
                        </div>
                      </div>
                      <span
                        style={{
                          flexShrink: 0,
                          background: (OWNER_COLORS[e.owner] || OWNER_COLORS.Samen).bg,
                          color: "#FFFFFF",
                          borderRadius: 999,
                          fontFamily: FONT_BODY,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "4px 9px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {e.owner}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}

            {(() => {
              const todayIso = toISO(new Date());
              const upcoming = [];
              for (let i = 0; i <= 5; i++) {
                const iso = toISO(addDays(fromISO(todayIso), i));
                birthdayEventsFor(iso, data.birthdays).forEach((b) => upcoming.push({ ...b, daysAway: i }));
              }
              if (upcoming.length === 0) return null;
              return (
                <>
                  <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginTop: 20, marginBottom: 8, textTransform: "uppercase" }}>
                    Verjaardagen
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {upcoming.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => openEditBirthday(b.birthdayId)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          background: "#FFF9EC",
                          borderRadius: 12,
                          padding: "12px 12px",
                          border: `1px solid ${THEME.border}`,
                          borderLeft: `5px solid ${BIRTHDAY_COLOR.bg}`,
                          cursor: "pointer",
                          textAlign: "left",
                          width: "100%",
                        }}
                      >
                        <span style={{ fontFamily: FONT_BODY, fontSize: 15, color: "#1E2A38", fontWeight: 500 }}>{b.title}</span>
                        <span style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, flexShrink: 0, marginLeft: 8 }}>
                          {b.daysAway === 0 ? "Vandaag" : b.daysAway === 1 ? "Morgen" : `over ${b.daysAway} dagen`}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              );
            })()}
          </>
        )}

        {tab === "boodschappen" && (
          <>
            <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, marginBottom: 14 }}>
              {data.stores.map((s) => {
                const c = colorFor(s, data.storeColors);
                const active = s === activeStore;
                return (
                  <button
                    key={s}
                    ref={(el) => {
                      storeChipRefs.current[s] = el;
                    }}
                    onClick={() => setActiveStore(s)}
                    style={{
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      fontSize: 13,
                      padding: "8px 14px",
                      borderRadius: 999,
                      border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                      background: active ? c.bg : "#fff",
                      color: active ? c.text : THEME.textMuted,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s}
                    {active && (
                      <span
                        role="button"
                        aria-label="Kleur wijzigen"
                        onClick={(e) => {
                          e.stopPropagation();
                          setColorEditStore((cur) => (cur === s ? null : s));
                        }}
                        style={{ display: "flex", alignItems: "center", opacity: 0.85 }}
                      >
                        <Palette size={13} />
                      </span>
                    )}
                    {active && (
                      <span
                        role="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStoreToDelete(s);
                        }}
                        style={{ display: "flex", alignItems: "center", opacity: 0.85 }}
                      >
                        <X size={13} />
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                onClick={() => setShowAddStore(true)}
                style={{
                  flexShrink: 0,
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  border: "1px dashed #B8C2CC",
                  background: "#fff",
                  color: THEME.textMuted,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Plus size={16} />
              </button>
            </div>

            {storeToDelete && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  background: "#FFF4F0",
                  border: "1px solid #F3C9BC",
                  borderRadius: 12,
                  padding: "10px 12px",
                  marginBottom: 14,
                }}
              >
                <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#8A3B1F" }}>
                  "{storeToDelete}" en zijn lijst verwijderen?
                </div>
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button
                    onClick={() => removeStore(storeToDelete)}
                    style={{ ...smallBtn, background: "#C8272A", padding: "6px 12px", fontSize: 12 }}
                  >
                    Verwijderen
                  </button>
                  <button
                    onClick={() => setStoreToDelete(null)}
                    style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}`, padding: "6px 12px", fontSize: 12 }}
                  >
                    Annuleren
                  </button>
                </div>
              </div>
            )}

            {showAddStore && (
              <div style={{ background: "#fff", borderRadius: 12, padding: 12, border: `1px solid ${THEME.border}`, marginBottom: 14 }}>
                <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  <input
                    autoFocus
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addStore()}
                    placeholder="Naam van winkel"
                    style={{ ...inputStyle, flex: 1 }}
                  />
                </div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 6 }}>
                  Kleur
                </div>
                <div style={{ marginBottom: 12 }}>
                  <ColorChoices value={newStoreColor.bg} onChange={(hex) => setNewStoreColor({ bg: hex, text: readableTextOn(hex) })} />
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={addStore} style={{ ...smallBtn, background: newStoreColor.bg, color: newStoreColor.text, flex: 1 }}>
                    Toevoegen
                  </button>
                  <button
                    onClick={() => {
                      setShowAddStore(false);
                      setNewStoreName("");
                      setNewStoreColor(STORE_COLOR_PALETTE[0]);
                    }}
                    style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                  >
                    Annuleren
                  </button>
                </div>
              </div>
            )}

            {colorEditStore && colorEditStore === activeStore && (
              <div style={{ background: "#fff", borderRadius: 12, padding: 12, border: `1px solid ${THEME.border}`, marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                    Kleur van {activeStore}
                  </div>
                  <div style={{ display: "flex", gap: 12 }}>
                    {data.storeColors?.[activeStore] && STORE_COLORS[activeStore] && (
                      <button
                        onClick={() => resetStoreColor(activeStore)}
                        style={{ background: "none", border: "none", padding: 0, color: THEME.textMuted, fontFamily: FONT_BODY, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                      >
                        Standaard
                      </button>
                    )}
                    <button
                      onClick={() => setColorEditStore(null)}
                      style={{ background: "none", border: "none", padding: 0, color: theme.bg, fontFamily: FONT_BODY, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      Klaar
                    </button>
                  </div>
                </div>
                <ColorChoices value={colorFor(activeStore, data.storeColors).bg} onChange={(hex) => setStoreColor(activeStore, hex)} />
              </div>
            )}

            {(data.favorites?.[activeStore] || []).length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 6 }}>
                  FAVORIETEN
                </div>
                <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
                  {data.favorites[activeStore].map((fav) => (
                    <button
                      key={fav}
                      onClick={() => addFromFavorite(activeStore, fav)}
                      style={{
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        background: "#FFF9EC",
                        border: `1px solid ${BIRTHDAY_COLOR.bg}55`,
                        borderRadius: 999,
                        padding: "6px 10px",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <Star size={12} color={BIRTHDAY_COLOR.bg} fill={BIRTHDAY_COLOR.bg} />
                      <span style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#1E2A38", fontWeight: 500 }}>{fav}</span>
                      <span
                        role="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          removeFavorite(activeStore, fav);
                        }}
                        style={{ display: "flex", alignItems: "center", color: "#C7CFD8" }}
                      >
                        <X size={12} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3 }}>
                {openCount === 0 ? "NIETS MEER NODIG" : `${openCount} OP DE LIJST`}
              </div>
              {currentList.some((it) => it.done) && (
                <button
                  onClick={clearDone}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    background: "none",
                    border: "none",
                    color: theme.bg,
                    fontFamily: FONT_BODY,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <Trash2 size={13} /> Verwijder aangevinkte
                </button>
              )}
            </div>

            {(() => {
              const displayList = currentList
                .filter((it) => it.done || isItemActive(it, todayIso))
                .slice()
                .sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
              const sortableIds = displayList.map((it) => it.id);
              return (
                <DndContext sensors={dragSensors} collisionDetection={closestCenter} onDragEnd={handleItemDragEnd(activeStore)}>
                  <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {currentList.length === 0 && (
                        <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "24px 4px" }}>
                          Nog niets toegevoegd voor {activeStore}.
                        </div>
                      )}
                      {displayList.map((it) => {
                  if (editingItem && editingItem.store === activeStore && editingItem.id === it.id) {
                    return (
                      <SortableRow key={it.id} id={it.id} disabled>
                        {() => (
                      <div
                        style={{ background: "#fff", borderRadius: 12, padding: 14, border: `1px solid ${theme.bg}` }}
                      >
                        <input
                          value={itemDraft.text}
                          onChange={(e) => setItemDraft({ ...itemDraft, text: e.target.value })}
                          style={{ ...inputStyle, width: "100%", marginBottom: 8 }}
                        />
                        <div style={{ marginBottom: 10 }}>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                            Pas kopen vanaf
                          </div>
                          <DateField
                            value={itemDraft.validFrom}
                            onChange={(v) => setItemDraft({ ...itemDraft, validFrom: v })}
                            onOpen={openDatePicker}
                          />
                        </div>
                        <div style={{ marginBottom: 10 }}>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                            In de bonus t/m
                          </div>
                          <DateField
                            value={itemDraft.validTo}
                            onChange={(v) => setItemDraft({ ...itemDraft, validTo: v })}
                            onOpen={openDatePicker}
                          />
                        </div>
                        <div style={{ marginBottom: 4 }}>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                            Aantal
                          </div>
                          <QtyStepper
                            qty={itemDraft.qty}
                            onChange={(delta) => setItemDraft({ ...itemDraft, qty: Math.max(1, itemDraft.qty + delta) })}
                            size="md"
                          />
                        </div>
                        <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: "#B0B8C1", marginBottom: 10 }}>
                          Vanaf/tot zijn optioneel — laat leeg voor een gewoon item.
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            onClick={saveEditItem}
                            disabled={!itemDraft.text.trim()}
                            style={{ ...smallBtn, background: theme.bg, flex: 1, opacity: itemDraft.text.trim() ? 1 : 0.5 }}
                          >
                            Opslaan
                          </button>
                          <button onClick={closeEditItem} style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}>
                            Annuleren
                          </button>
                        </div>
                      </div>
                        )}
                      </SortableRow>
                    );
                  }
                  const daysLeft = it.validTo ? daysUntil(it.validTo, todayIso) : null;
                  const urgent = daysLeft !== null && daysLeft <= 2;
                  return (
                    <SortableRow key={it.id} id={it.id} disabled={it.done}>
                      {({ attributes, listeners }) => (
                    <div
                      onClick={() => openEditItem(activeStore, it)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        background: "#fff",
                        borderRadius: 12,
                        padding: "12px 12px",
                        border: `1px solid ${urgent && !it.done ? "#F3C9BC" : THEME.border}`,
                        cursor: "pointer",
                      }}
                    >
                      {!it.done && (
                        <div
                          {...attributes}
                          {...listeners}
                          onClick={(ev) => ev.stopPropagation()}
                          style={{
                            flexShrink: 0,
                            color: "#C7CFD8",
                            cursor: "grab",
                            touchAction: "none",
                            display: "flex",
                            alignItems: "center",
                            padding: "4px 2px",
                          }}
                        >
                          <GripVertical size={16} />
                        </div>
                      )}
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          toggleItem(it.id);
                        }}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          border: it.done ? "none" : "2px solid #C7CFD8",
                          background: it.done ? "#2B7A4B" : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {it.done && <Check size={14} color="#fff" strokeWidth={3} />}
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: FONT_BODY,
                            fontSize: 15,
                            color: it.done ? "#B0B8C1" : "#1E2A38",
                            textDecoration: it.done ? "line-through" : "none",
                          }}
                        >
                          {it.text}
                          {(it.qty || 1) > 1 ? ` (${it.qty}×)` : ""}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2, flexWrap: "wrap" }}>
                          {it.addedBy && (
                            <span style={{ fontFamily: FONT_BODY, fontSize: 11, color: "#B0B8C1" }}>
                              toegevoegd door {it.addedBy}
                            </span>
                          )}
                          {it.validTo && !it.done && (
                            <span
                              style={{
                                fontFamily: FONT_BODY,
                                fontSize: 11,
                                fontWeight: 700,
                                color: urgent ? "#C8272A" : THEME.textMuted,
                                border: `1px solid ${urgent ? "#C8272A" : THEME.borderStrong}`,
                                borderRadius: 999,
                                padding: "1px 7px",
                              }}
                            >
                              {urgent ? "⚡ " : ""}t/m {dayLabel(it.validTo)}
                            </span>
                          )}
                        </div>
                      </div>
                      {!it.done && (
                        <QtyStepper qty={it.qty || 1} onChange={(delta) => changeQty(activeStore, it.id, delta)} />
                      )}
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          toggleFavorite(activeStore, it.text);
                        }}
                        style={{ background: "none", border: "none", cursor: "pointer", padding: 4, flexShrink: 0, display: "flex" }}
                      >
                        <Star
                          size={16}
                          color={isFavorite(activeStore, it.text) ? BIRTHDAY_COLOR.bg : "#C7CFD8"}
                          fill={isFavorite(activeStore, it.text) ? BIRTHDAY_COLOR.bg : "none"}
                        />
                      </button>
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          removeItem(it.id);
                        }}
                        style={{ background: "none", border: "none", color: "#C7CFD8", cursor: "pointer", padding: 4, flexShrink: 0 }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                      )}
                    </SortableRow>
                  );
                })}
                    </div>
                  </SortableContext>
                </DndContext>
              );
            })()}

            {upcomingItems.length > 0 && (
              <>
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginTop: 18, marginBottom: 8, textTransform: "uppercase" }}>
                  Binnenkort in de bonus
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {upcomingItems
                    .slice()
                    .sort((a, b) => (a.validFrom || "").localeCompare(b.validFrom || ""))
                    .map((it) => {
                      if (editingItem && editingItem.store === activeStore && editingItem.id === it.id) {
                        return (
                          <div
                            key={it.id}
                            style={{ background: "#fff", borderRadius: 12, padding: 14, border: `1px solid ${theme.bg}` }}
                          >
                            <input
                              value={itemDraft.text}
                              onChange={(e) => setItemDraft({ ...itemDraft, text: e.target.value })}
                              style={{ ...inputStyle, width: "100%", marginBottom: 8 }}
                            />
                            <div style={{ marginBottom: 10 }}>
                              <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                                Pas kopen vanaf
                              </div>
                              <DateField
                                value={itemDraft.validFrom}
                                onChange={(v) => setItemDraft({ ...itemDraft, validFrom: v })}
                                onOpen={openDatePicker}
                              />
                            </div>
                            <div style={{ marginBottom: 10 }}>
                              <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                                In de bonus t/m
                              </div>
                              <DateField
                                value={itemDraft.validTo}
                                onChange={(v) => setItemDraft({ ...itemDraft, validTo: v })}
                                onOpen={openDatePicker}
                              />
                            </div>
                            <div style={{ marginBottom: 4 }}>
                              <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                                Aantal
                              </div>
                              <QtyStepper
                                qty={itemDraft.qty}
                                onChange={(delta) => setItemDraft({ ...itemDraft, qty: Math.max(1, itemDraft.qty + delta) })}
                                size="md"
                              />
                            </div>
                            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                              <button
                                onClick={saveEditItem}
                                disabled={!itemDraft.text.trim()}
                                style={{ ...smallBtn, background: theme.bg, flex: 1, opacity: itemDraft.text.trim() ? 1 : 0.5 }}
                              >
                                Opslaan
                              </button>
                              <button onClick={closeEditItem} style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}>
                                Annuleren
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={it.id}
                          onClick={() => openEditItem(activeStore, it)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            background: "#F5F6F8",
                            borderRadius: 12,
                            padding: "12px 12px",
                            border: `1px solid ${THEME.border}`,
                            cursor: "pointer",
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontFamily: FONT_BODY, fontSize: 15, color: THEME.textMuted }}>
                              {it.text}
                              {(it.qty || 1) > 1 ? ` (${it.qty}×)` : ""}
                            </div>
                            <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: "#B0B8C1", marginTop: 2 }}>
                              vanaf {dayLabel(it.validFrom)}
                              {it.validTo ? ` · t/m ${dayLabel(it.validTo)}` : ""}
                            </div>
                          </div>
                          <button
                            onClick={(ev) => {
                              ev.stopPropagation();
                              toggleFavorite(activeStore, it.text);
                            }}
                            style={{ background: "none", border: "none", cursor: "pointer", padding: 4, flexShrink: 0, display: "flex" }}
                          >
                            <Star
                              size={16}
                              color={isFavorite(activeStore, it.text) ? BIRTHDAY_COLOR.bg : "#C7CFD8"}
                              fill={isFavorite(activeStore, it.text) ? BIRTHDAY_COLOR.bg : "none"}
                            />
                          </button>
                          <button
                            onClick={(ev) => {
                              ev.stopPropagation();
                              removeItem(it.id);
                            }}
                            style={{ background: "none", border: "none", color: "#C7CFD8", cursor: "pointer", padding: 4, flexShrink: 0 }}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </>
        )}

        {tab === "klantkaarten" && (
          <>
            {data.cards.length > 0 && (
              <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginBottom: 10 }}>
                Tik op een kaart om 'm groot te tonen en te scannen.
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {data.cards.length === 0 && !showAddCard && (
                <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "24px 4px" }}>
                  Nog geen klantkaarten toegevoegd.
                </div>
              )}
              {data.cards.map((c) => {
                const fg = readableTextOn(c.color);
                const fgSoft = fg === "#FFFFFF" ? "rgba(255,255,255,0.2)" : "rgba(15,42,74,0.12)";
                return (
                <div key={c.id}>
                <div
                  onClick={() => setOpenCardId(c.id)}
                  style={{
                    borderRadius: 16,
                    padding: "18px 18px",
                    background: c.color,
                    color: fg,
                    position: "relative",
                    boxShadow: "0 4px 14px rgba(15,42,74,0.18)",
                    cursor: "pointer",
                  }}
                >
                  <button
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setColorEditCardId((cur) => (cur === c.id ? null : c.id));
                    }}
                    aria-label="Kleur wijzigen"
                    style={{
                      position: "absolute",
                      top: 12,
                      right: 42,
                      background: fgSoft,
                      border: "none",
                      borderRadius: 999,
                      width: 22,
                      height: 22,
                      color: fg,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 0,
                    }}
                  >
                    <Palette size={12} />
                  </button>
                  <button
                    onClick={(ev) => {
                      ev.stopPropagation();
                      removeCard(c.id);
                    }}
                    style={{
                      position: "absolute",
                      top: 12,
                      right: 12,
                      background: fgSoft,
                      border: "none",
                      borderRadius: 999,
                      width: 22,
                      height: 22,
                      color: fg,
                      cursor: "pointer",
                    }}
                  >
                    <X size={13} />
                  </button>
                  <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, marginBottom: 4 }}>{c.store}</div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: 1.5, opacity: 0.85 }}>
                    {c.number}
                  </div>
                </div>
                {colorEditCardId === c.id && (
                  <div style={{ background: "#fff", borderRadius: 12, padding: 12, border: `1px solid ${THEME.border}`, marginTop: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                        Kleur van {c.store}
                      </div>
                      <button
                        onClick={() => setColorEditCardId(null)}
                        style={{ background: "none", border: "none", padding: 0, color: theme.bg, fontFamily: FONT_BODY, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        Klaar
                      </button>
                    </div>
                    <ColorChoices value={c.color} onChange={(hex) => setCardColor(c.id, hex)} />
                  </div>
                )}
                </div>
                );
              })}
            </div>

            {showAddCard ? (
              <div style={{ marginTop: 14, background: "#fff", borderRadius: 14, padding: 16, border: `1px solid ${THEME.border}` }}>
                <input
                  value={newCard.store}
                  onChange={(e) => setNewCard({ ...newCard, store: e.target.value })}
                  placeholder="Winkelnaam"
                  style={{ ...inputStyle, width: "100%", marginBottom: 8 }}
                />
                <input
                  value={newCard.number}
                  onChange={(e) => setNewCard({ ...newCard, number: e.target.value })}
                  placeholder="Kaartnummer"
                  style={{ ...inputStyle, width: "100%", marginBottom: 10 }}
                />
                <div style={{ marginBottom: 12 }}>
                  <ColorChoices value={newCard.color} onChange={(hex) => setNewCard({ ...newCard, color: hex })} />
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={addCard} style={{ ...smallBtn, background: theme.bg, flex: 1 }}>Kaart opslaan</button>
                  <button
                    onClick={() => setShowAddCard(false)}
                    style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                  >
                    Annuleren
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowAddCard(true)}
                style={{
                  marginTop: 14,
                  width: "100%",
                  padding: "12px",
                  borderRadius: 12,
                  border: "1px dashed #B8C2CC",
                  background: "#fff",
                  color: THEME.textMuted,
                  fontFamily: FONT_BODY,
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Plus size={15} /> Klantkaart toevoegen
              </button>
            )}
          </>
        )}

        {tab === "taken" && (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3 }}>
                {(data.todos || []).filter((t) => getTodoStatus(t) !== "klaar").length === 0 ? "NIETS TE DOEN" : `${(data.todos || []).filter((t) => getTodoStatus(t) !== "klaar").length} OPEN`}
              </div>
              {(data.todos || []).some((t) => getTodoStatus(t) === "klaar") && (
                <button
                  onClick={clearDoneTodos}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    background: "none",
                    border: "none",
                    color: theme.bg,
                    fontFamily: FONT_BODY,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <Trash2 size={13} /> Verwijder afgeronde
                </button>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
              {(data.todos || []).length === 0 && (
                <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "12px 2px" }}>
                  Nog geen taken toegevoegd.
                </div>
              )}
              {(data.todos || [])
                .slice()
                .sort((a, b) => {
                  const sa = getTodoStatus(a);
                  const sb = getTodoStatus(b);
                  if ((sa === "klaar") !== (sb === "klaar")) return sa === "klaar" ? 1 : -1;
                  return (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""));
                })
                .map((t) => {
                  const c = OWNER_COLORS[t.owner] || OWNER_COLORS.Samen;
                  const status = getTodoStatus(t);
                  const meta = STATUS_META[status];
                  const isDone = status === "klaar";
                  const daysLeft = t.date ? daysUntil(t.date, todayIso) : null;
                  const urgent = !isDone && daysLeft !== null && daysLeft <= 2;
                  return (
                    <div
                      key={t.id}
                      onClick={() => openEditTodo(t)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        background: "#fff",
                        borderRadius: 12,
                        padding: "12px 12px",
                        border: `1px solid ${urgent ? "#F3C9BC" : THEME.border}`,
                        borderLeft: `5px solid ${c.bg}`,
                        cursor: "pointer",
                      }}
                    >
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          cycleTodoStatus(t.id);
                        }}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          border: isDone ? "none" : `2px solid ${meta.color}`,
                          background: isDone ? meta.color : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {isDone && <Check size={14} color="#fff" strokeWidth={3} />}
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: FONT_BODY,
                            fontSize: 15,
                            color: isDone ? "#B0B8C1" : "#1E2A38",
                            textDecoration: isDone ? "line-through" : "none",
                          }}
                        >
                          {t.title}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                          <span
                            style={{
                              fontFamily: FONT_BODY,
                              fontSize: 11,
                              fontWeight: 700,
                              color: meta.color,
                              border: `1px solid ${meta.color}`,
                              borderRadius: 999,
                              padding: "1px 8px",
                            }}
                          >
                            {meta.label}
                          </span>
                          {t.date && (
                            <span
                              style={{
                                fontFamily: FONT_BODY,
                                fontSize: 11,
                                fontWeight: 700,
                                color: urgent ? "#C8272A" : THEME.textMuted,
                                border: `1px solid ${urgent ? "#C8272A" : THEME.borderStrong}`,
                                borderRadius: 999,
                                padding: "1px 8px",
                              }}
                            >
                              {urgent ? "⚡ " : ""}vóór/op {dayLabel(t.date)}
                              {t.time ? ` ${t.time}` : ""}
                            </span>
                          )}
                          {(t.owner || t.pickedUpBy) && (
                            <span style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted }}>
                              {t.owner}
                              {t.pickedUpBy ? ` · opgepakt door ${t.pickedUpBy}` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          removeTodo(t.id);
                        }}
                        style={{ background: "none", border: "none", color: "#C7CFD8", cursor: "pointer", padding: 4, flexShrink: 0 }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  );
                })}
            </div>

            {showAddTodo ? (
              <div style={{ background: "#fff", borderRadius: 14, padding: 16, border: `1px solid ${THEME.border}` }}>
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 10, textTransform: "uppercase" }}>
                  {editingTodoId ? "Taak bewerken" : "Nieuwe taak"}
                </div>
                <input
                  value={newTodo.title}
                  onChange={(e) => setNewTodo({ ...newTodo, title: e.target.value })}
                  placeholder="Wat moet er gebeuren?"
                  style={{ ...inputStyle, width: "100%", marginBottom: 8 }}
                />
                <div style={{ marginBottom: 10 }}>
                  <DateField value={newTodo.date} onChange={(v) => setNewTodo({ ...newTodo, date: v })} onOpen={openDatePicker} />
                </div>
                {newTodo.date && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                      Tijd (optioneel)
                    </div>
                    <TimeSelect value={newTodo.time} onChange={(v) => setNewTodo({ ...newTodo, time: v })} />
                  </div>
                )}
                <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                  {["Emile", "Emily", "Samen"].map((o) => {
                    const c = OWNER_COLORS[o];
                    const active = newTodo.owner === o;
                    return (
                      <button
                        key={o}
                        onClick={() => setNewTodo({ ...newTodo, owner: o })}
                        style={{
                          fontFamily: FONT_BODY,
                          fontWeight: 600,
                          fontSize: 12,
                          padding: "7px 12px",
                          borderRadius: 999,
                          border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                          background: active ? c.bg : "#fff",
                          color: active ? c.text : THEME.textMuted,
                          cursor: "pointer",
                        }}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>

                <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                  Status
                </div>
                <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}>
                  {STATUS_ORDER.map((s) => {
                    const meta = STATUS_META[s];
                    const active = newTodo.status === s;
                    return (
                      <button
                        key={s}
                        onClick={() =>
                          setNewTodo({
                            ...newTodo,
                            status: s,
                            pickedUpBy: s === "bezig" && !newTodo.pickedUpBy ? user : newTodo.pickedUpBy,
                          })
                        }
                        style={{
                          flexShrink: 0,
                          fontFamily: FONT_BODY,
                          fontWeight: 600,
                          fontSize: 12,
                          padding: "7px 12px",
                          borderRadius: 999,
                          border: active ? "none" : `1px solid ${meta.color}`,
                          background: active ? meta.color : "#fff",
                          color: active ? "#fff" : meta.color,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>

                {newTodo.status !== "te_doen" && (
                  <>
                    <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                      Opgepakt door
                    </div>
                    <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                      {["", "Emile", "Emily"].map((p) => {
                        const active = (newTodo.pickedUpBy || "") === p;
                        const c = p ? OWNER_COLORS[p] : null;
                        return (
                          <button
                            key={p || "niemand"}
                            onClick={() => setNewTodo({ ...newTodo, pickedUpBy: p })}
                            style={{
                              fontFamily: FONT_BODY,
                              fontWeight: 600,
                              fontSize: 12,
                              padding: "7px 12px",
                              borderRadius: 999,
                              border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                              background: active ? (c ? c.bg : THEME.textMuted) : "#fff",
                              color: active ? "#fff" : THEME.textMuted,
                              cursor: "pointer",
                            }}
                          >
                            {p || "Niemand"}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                {!newTodo.title.trim() && (
                  <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: "#C8272A", marginBottom: 8 }}>
                    Vul een omschrijving in om op te slaan.
                  </div>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={saveTodo}
                    disabled={!newTodo.title.trim()}
                    style={{
                      ...smallBtn,
                      background: theme.bg,
                      flex: 1,
                      opacity: !newTodo.title.trim() ? 0.5 : 1,
                      cursor: !newTodo.title.trim() ? "not-allowed" : "pointer",
                    }}
                  >
                    {editingTodoId ? "Wijzigingen opslaan" : "Taak opslaan"}
                  </button>
                  <button
                    onClick={closeTodoForm}
                    style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                  >
                    Annuleren
                  </button>
                </div>
                {editingTodoId && (
                  <button
                    onClick={() => removeTodo(editingTodoId)}
                    style={{
                      marginTop: 8,
                      width: "100%",
                      background: "none",
                      border: "none",
                      color: "#C8272A",
                      fontFamily: FONT_BODY,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      padding: 6,
                    }}
                  >
                    Taak verwijderen
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={openAddTodo}
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: 12,
                  border: "1px dashed #B8C2CC",
                  background: "#fff",
                  color: THEME.textMuted,
                  fontFamily: FONT_BODY,
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Plus size={15} /> Taak toevoegen
              </button>
            )}
          </>
        )}

        {tab === "eten" && (
          <>
            {(mealView === "list" || mealView === "weekmenu") && (
              <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                <button
                  onClick={() => setMealView("list")}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: 10,
                    border: mealView === "list" ? "none" : `1px solid ${THEME.borderStrong}`,
                    background: mealView === "list" ? theme.bg : "#fff",
                    color: mealView === "list" ? "#fff" : THEME.textMuted,
                    fontFamily: FONT_BODY,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Maaltijden
                </button>
                <button
                  onClick={() => setMealView("weekmenu")}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: 10,
                    border: mealView === "weekmenu" ? "none" : `1px solid ${THEME.borderStrong}`,
                    background: mealView === "weekmenu" ? theme.bg : "#fff",
                    color: mealView === "weekmenu" ? "#fff" : THEME.textMuted,
                    fontFamily: FONT_BODY,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Weekmenu
                </button>
              </div>
            )}

            {mealView === "list" && (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
                  {(data.meals || []).length === 0 && (
                    <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "24px 4px" }}>
                      Nog geen maaltijden opgeslagen.
                    </div>
                  )}
                  {(data.meals || []).map((meal) => {
                    const storeSet = [...new Set(meal.ingredients.map((i) => i.store).filter(Boolean))];
                    const stockCount = meal.ingredients.filter((i) => i.stock).length;
                    return (
                      <div
                        key={meal.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          background: "#fff",
                          border: `1px solid ${THEME.border}`,
                          borderRadius: 14,
                          padding: "13px 14px",
                          boxShadow: THEME.shadowSm,
                        }}
                      >
                        <button
                          onClick={() => openMealReview(meal)}
                          style={{ flex: 1, minWidth: 0, background: "none", border: "none", cursor: "pointer", textAlign: "left", padding: 0 }}
                        >
                          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 600, color: THEME.text }}>{meal.name}</div>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginTop: 3 }}>
                            {meal.ingredients.length} ingrediënten{stockCount > 0 ? ` · ${stockCount} voorraad` : ""}
                          </div>
                          <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
                            {storeSet.map((s) => (
                              <span
                                key={s}
                                style={{
                                  fontFamily: FONT_BODY,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: "#fff",
                                  background: colorFor(s, data.storeColors).bg,
                                  borderRadius: 999,
                                  padding: "2px 8px",
                                }}
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </button>
                        <button
                          onClick={() => openMealEdit(meal)}
                          style={{ background: "none", border: "none", color: THEME.textFaint, cursor: "pointer", padding: 4, flexShrink: 0 }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => removeMeal(meal.id)}
                          style={{ background: "none", border: "none", color: THEME.textFaint, cursor: "pointer", padding: 4, flexShrink: 0 }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  onClick={openMealAdd}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: 12,
                    border: `1px dashed ${THEME.borderStrong}`,
                    background: "#fff",
                    color: THEME.textMuted,
                    fontFamily: FONT_BODY,
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Plus size={15} /> Maaltijd toevoegen
                </button>
              </>
            )}

            {mealView === "add" && (
              <>
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 10, textTransform: "uppercase" }}>
                  {editingMealId ? "Maaltijd bewerken" : "Nieuwe maaltijd"}
                </div>
                <input
                  value={newMealDraft.name}
                  onChange={(e) => setNewMealDraft({ ...newMealDraft, name: e.target.value })}
                  placeholder="Naam, bijv. Spaghetti bolognese"
                  style={{ ...inputStyle, width: "100%", marginBottom: 12 }}
                />

                {newMealDraft.ingredients.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
                    {newMealDraft.ingredients.map((ing) => (
                      <div
                        key={ing.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          background: "#fff",
                          border: `1px solid ${THEME.border}`,
                          borderRadius: 10,
                          padding: "8px 10px",
                        }}
                      >
                        <span style={{ flex: 1, minWidth: 0, fontFamily: FONT_BODY, fontSize: 13, color: THEME.text }}>
                          {ing.text}
                          {ing.amount ? <span style={{ color: THEME.textMuted }}> — {ing.amount}</span> : ""}
                        </span>
                        {ing.stock && (
                          <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: THEME.textMuted, flexShrink: 0 }}>voorraad</span>
                        )}
                        {ing.store ? (
                          <span
                            style={{
                              fontFamily: FONT_BODY,
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#fff",
                              background: colorFor(ing.store, data.storeColors).bg,
                              borderRadius: 999,
                              padding: "2px 8px",
                              flexShrink: 0,
                            }}
                          >
                            {ing.store}
                          </span>
                        ) : (
                          <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: THEME.textFaint, flexShrink: 0 }}>geen winkel</span>
                        )}
                        <button
                          onClick={() => removeIngredientFromMealDraft(ing.id)}
                          style={{ background: "none", border: "none", color: THEME.textFaint, cursor: "pointer", display: "flex", flexShrink: 0 }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ background: "#fff", border: `1px solid ${THEME.border}`, borderRadius: 12, padding: 12, marginBottom: 14 }}>
                  <div style={{ fontFamily: FONT_BODY, fontSize: 11, fontWeight: 700, color: THEME.textMuted, marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                    Ingrediënt toevoegen
                  </div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <input
                      value={draftIngredient.text}
                      onChange={(e) => setDraftIngredient({ ...draftIngredient, text: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && addIngredientToMealDraft()}
                      placeholder="Bijv. Kipfilet"
                      style={{ ...inputStyle, flex: 1.2, minWidth: 0 }}
                    />
                    <input
                      value={draftIngredient.amount}
                      onChange={(e) => setDraftIngredient({ ...draftIngredient, amount: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && addIngredientToMealDraft()}
                      placeholder="bijv. 600 gram"
                      style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
                    <button
                      onClick={() => setDraftIngredient({ ...draftIngredient, store: "" })}
                      style={{
                        fontFamily: FONT_BODY,
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "5px 10px",
                        borderRadius: 999,
                        border: !draftIngredient.store ? "none" : `1px solid ${THEME.border}`,
                        background: !draftIngredient.store ? THEME.textMuted : "#fff",
                        color: !draftIngredient.store ? "#fff" : THEME.textMuted,
                        cursor: "pointer",
                      }}
                    >
                      Geen winkel
                    </button>
                    {data.stores.map((s) => (
                      <button
                        key={s}
                        onClick={() => setDraftIngredient({ ...draftIngredient, store: s })}
                        style={{
                          fontFamily: FONT_BODY,
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "5px 10px",
                          borderRadius: 999,
                          border: draftIngredient.store === s ? "none" : `1px solid ${THEME.border}`,
                          background: draftIngredient.store === s ? colorFor(s, data.storeColors).bg : "#fff",
                          color: draftIngredient.store === s ? colorFor(s, data.storeColors).text : THEME.textMuted,
                          cursor: "pointer",
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, cursor: "pointer" }}>
                    <span
                      onClick={() => setDraftIngredient({ ...draftIngredient, stock: !draftIngredient.stock })}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 5,
                        border: draftIngredient.stock ? "none" : `2px solid ${THEME.borderStrong}`,
                        background: draftIngredient.stock ? theme.bg : "transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {draftIngredient.stock && <Check size={11} color="#fff" strokeWidth={3} />}
                    </span>
                    <span style={{ fontFamily: FONT_BODY, fontSize: 13, color: THEME.text }}>
                      Vaste voorraad (staat meestal al in huis)
                    </span>
                  </label>
                  <button
                    onClick={addIngredientToMealDraft}
                    disabled={!draftIngredient.text.trim()}
                    style={{
                      width: "100%",
                      padding: "8px",
                      borderRadius: 8,
                      border: `1px dashed ${THEME.borderStrong}`,
                      background: "#fff",
                      color: theme.bg,
                      fontFamily: FONT_BODY,
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: "pointer",
                      opacity: !draftIngredient.text.trim() ? 0.5 : 1,
                    }}
                  >
                    + Ingrediënt toevoegen aan lijst
                  </button>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={saveMealDraft}
                    disabled={!newMealDraft.name.trim() || newMealDraft.ingredients.length === 0}
                    style={{
                      ...smallBtn,
                      background: theme.bg,
                      flex: 1,
                      opacity: !newMealDraft.name.trim() || newMealDraft.ingredients.length === 0 ? 0.5 : 1,
                    }}
                  >
                    {editingMealId ? "Wijzigingen opslaan" : "Maaltijd opslaan"}
                  </button>
                  <button
                    onClick={() => {
                      setEditingMealId(null);
                      setMealView("list");
                    }}
                    style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                  >
                    Annuleren
                  </button>
                </div>
              </>
            )}

            {mealView === "review" && activeMeal && (
              <>
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 600, color: THEME.text, marginBottom: 4 }}>
                  {activeMeal.name}
                </div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginBottom: 14 }}>
                  Verse ingrediënten staan al aangevinkt. Voorraad-items niet — vink aan wat je toch nodig hebt.
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18 }}>
                  {activeMeal.ingredients.map((ing) => (
                    <button
                      key={ing.id}
                      onClick={() => setMealChecked({ ...mealChecked, [ing.id]: !mealChecked[ing.id] })}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        background: "#fff",
                        border: `1px solid ${THEME.border}`,
                        borderRadius: 12,
                        padding: "11px 12px",
                        cursor: "pointer",
                        textAlign: "left",
                        width: "100%",
                        opacity: ing.stock && !mealChecked[ing.id] ? 0.7 : 1,
                      }}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          border: mealChecked[ing.id] ? "none" : `2px solid ${THEME.borderStrong}`,
                          background: mealChecked[ing.id] ? theme.bg : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {mealChecked[ing.id] && <Check size={13} color="#fff" strokeWidth={3} />}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, fontFamily: FONT_BODY, fontSize: 14, color: THEME.text, fontWeight: 500 }}>
                        {ing.text}
                        {ing.amount ? <span style={{ color: THEME.textMuted, fontWeight: 400 }}> — {ing.amount}</span> : ""}
                      </span>
                      {ing.stock && (
                        <span
                          style={{
                            fontFamily: FONT_BODY,
                            fontSize: 10,
                            fontWeight: 700,
                            color: THEME.textMuted,
                            border: `1px solid ${THEME.border}`,
                            borderRadius: 999,
                            padding: "2px 7px",
                            flexShrink: 0,
                          }}
                        >
                          voorraad
                        </span>
                      )}
                      {ing.store ? (
                        <span
                          style={{
                            fontFamily: FONT_BODY,
                            fontSize: 10,
                            fontWeight: 700,
                            color: colorFor(ing.store, data.storeColors).text,
                            background: colorFor(ing.store, data.storeColors).bg,
                            borderRadius: 999,
                            padding: "2px 8px",
                            flexShrink: 0,
                          }}
                        >
                          {ing.store}
                        </span>
                      ) : (
                        <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: THEME.textFaint, flexShrink: 0 }}>geen winkel</span>
                      )}
                    </button>
                  ))}
                </div>
                {activeMeal.ingredients.some((ing) => mealChecked[ing.id] && !ing.store) && (
                  <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginBottom: 10 }}>
                    Items zonder winkel worden niet aan een lijstje toegevoegd.
                  </div>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={confirmMealToGroceries} style={{ ...smallBtn, background: theme.bg, flex: 1 }}>
                    {activeMeal.ingredients.filter((ing) => mealChecked[ing.id] && ing.store).length} items toevoegen
                  </button>
                  <button
                    onClick={() => setMealView("list")}
                    style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                  >
                    Annuleren
                  </button>
                </div>
              </>
            )}

            {mealView === "confirmed" && mealConfirmedInfo && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", paddingTop: 30 }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 999,
                    background: THEME.accentSoft,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 14,
                  }}
                >
                  <Check size={26} color={THEME.accentDeep} strokeWidth={2.5} />
                </div>
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 600, color: THEME.text, marginBottom: 4 }}>
                  {mealConfirmedInfo.count} items toegevoegd
                </div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: THEME.textMuted, marginBottom: 18 }}>
                  Van "{mealConfirmedInfo.mealName}" naar:
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
                  {Object.entries(mealConfirmedInfo.byStore).map(([store, n]) => (
                    <div
                      key={store}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        background: "#fff",
                        border: `1px solid ${THEME.border}`,
                        borderRadius: 10,
                        padding: "10px 14px",
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_BODY,
                          fontSize: 11,
                          fontWeight: 700,
                          color: colorFor(store, data.storeColors).text,
                          background: colorFor(store, data.storeColors).bg,
                          borderRadius: 999,
                          padding: "3px 9px",
                        }}
                      >
                        {store}
                      </span>
                      <span style={{ fontFamily: FONT_BODY, fontSize: 13, color: THEME.textMuted }}>
                        {n} item{n > 1 ? "s" : ""}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => setMealView("list")}
                  style={{ marginTop: 22, background: "none", border: "none", color: theme.bg, fontFamily: FONT_BODY, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                >
                  Terug naar maaltijden
                </button>
              </div>
            )}

            {mealView === "weekmenu" && (
              <>
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginBottom: 12 }}>
                  Terugkerend weekschema — dezelfde planning elke week, tot je 'm aanpast.
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {WEEK_ORDER.map((day) => {
                    const mealId = (data.weekPlan || {})[day];
                    const meal = (data.meals || []).find((m) => m.id === mealId);
                    return (
                      <div
                        key={day}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          background: "#fff",
                          border: `1px solid ${THEME.border}`,
                          borderRadius: 12,
                          padding: "10px 12px",
                        }}
                      >
                        <div style={{ width: 74, flexShrink: 0, fontFamily: FONT_BODY, fontSize: 12, fontWeight: 700, color: THEME.textMuted }}>
                          {day}
                        </div>
                        {meal ? (
                          <>
                            <button
                              onClick={() => openMealReview(meal)}
                              style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, cursor: "pointer", background: "none", border: "none", padding: 0, textAlign: "left" }}
                            >
                              <span
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: 8,
                                  background: `${MEAL_ACCENT}22`,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  flexShrink: 0,
                                }}
                              >
                                <UtensilsCrossed size={13} color={MEAL_ACCENT} />
                              </span>
                              <span style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: 600, color: THEME.text }}>{meal.name}</span>
                            </button>
                            <button
                              onClick={() => clearWeekPlanDay(day)}
                              style={{ background: "none", border: "none", color: THEME.textFaint, cursor: "pointer", display: "flex" }}
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => {
                              setPickingDay(day);
                              setMealView("daypick");
                            }}
                            style={{
                              flex: 1,
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              background: "none",
                              border: "none",
                              color: THEME.textFaint,
                              fontFamily: FONT_BODY,
                              fontSize: 13,
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            <Plus size={14} /> Kies een maaltijd
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {mealView === "daypick" && (
              <>
                <button
                  onClick={() => setMealView("weekmenu")}
                  style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: 700, color: theme.bg, background: "none", border: "none", cursor: "pointer", marginBottom: 14, padding: 0 }}
                >
                  ‹ Terug naar weekmenu
                </button>
                {(data.meals || []).length === 0 ? (
                  <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "12px 2px" }}>
                    Nog geen maaltijden opgeslagen — maak er eerst een aan bij "Maaltijden".
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {(data.meals || []).map((meal) => (
                      <button
                        key={meal.id}
                        onClick={() => setWeekPlanDay(pickingDay, meal.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          background: "#fff",
                          border: `1px solid ${THEME.border}`,
                          borderRadius: 12,
                          padding: "12px 14px",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        <UtensilsCrossed size={16} color={MEAL_ACCENT} />
                        <span style={{ fontFamily: FONT_BODY, fontSize: 14, fontWeight: 600, color: THEME.text }}>{meal.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === "agenda" && (
          <>
            <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, marginBottom: 14 }}>
              {["Alles", "Emile", "Emily", "Samen"].map((f) => {
                const c = f === "Alles" ? { bg: THEME.text, text: "#fff" } : OWNER_COLORS[f];
                const active = agendaFilter === f;
                return (
                  <button
                    key={f}
                    onClick={() => setAgendaFilter(f)}
                    style={{
                      flexShrink: 0,
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      fontSize: 13,
                      padding: "8px 14px",
                      borderRadius: 999,
                      border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                      background: active ? c.bg : "#fff",
                      color: active ? c.text : THEME.textMuted,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {f}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ display: "flex", gap: 2, background: THEME.border, borderRadius: 10, padding: 3 }}>
                {["dag", "week", "maand"].map((v) => (
                  <button
                    key={v}
                    onClick={() => setAgendaView(v)}
                    style={{
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      fontSize: 12,
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "none",
                      cursor: "pointer",
                      background: agendaView === v ? "#fff" : "transparent",
                      color: agendaView === v ? THEME.text : THEME.textMuted,
                      textTransform: "capitalize",
                      boxShadow: agendaView === v ? "0 1px 3px rgba(15,42,74,0.15)" : "none",
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <button
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  style={{ fontFamily: FONT_BODY, fontSize: 12, fontWeight: 600, color: THEME.textMuted, background: "none", border: "none", cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  Importeren
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".ics,.vcf,text/calendar,text/vcard,text/x-vcard"
                  onChange={handleICSFile}
                  style={{ display: "none" }}
                />
                <button
                  onClick={goToday}
                  style={{ fontFamily: FONT_BODY, fontSize: 12, fontWeight: 600, color: theme.bg, background: "none", border: "none", cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  Vandaag
                </button>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, marginBottom: 14 }}>
              <button onClick={() => shiftCursor(-1)} style={navArrow}>‹</button>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 15, color: THEME.text, textTransform: "capitalize", minWidth: 0, textAlign: "center" }}>
                {periodLabel}
              </div>
              <button onClick={() => shiftCursor(1)} style={navArrow}>›</button>
            </div>

                {agendaView === "dag" && (
                  <DayList
                    dateISO={cursorDate}
                    items={getDayItems(cursorDate)}
                    onRemove={removeEvent}
                    onEdit={openEditEvent}
                    onEditBirthday={openEditBirthday}
                    onRequestRemove={requestRemoveEvent}
                    onAdd={() => openAddEvent(cursorDate)}
                  />
                )}

                {agendaView === "week" &&
                  Array.from({ length: 7 }, (_, i) => toISO(addDays(startOfWeek(cursorD), i))).map((iso) => {
                    const dayItems = getDayItems(iso);
                    const allDayItems = dayItems.filter((e) => e.isBirthday || e.allDay);
                    const timedItems = dayItems.filter((e) => !e.isBirthday && !e.allDay);
                    return (
                      <div key={iso} style={{ marginBottom: 16 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, textTransform: "uppercase" }}>
                            {dayLabel(iso)}
                          </div>
                          <button
                            onClick={() => openAddEvent(iso)}
                            style={{ background: "none", border: "none", color: "#B8C2CC", cursor: "pointer", padding: 2 }}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        {dayItems.length === 0 ? (
                          <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: "#C7CFD8", paddingLeft: 2 }}>—</div>
                        ) : (
                          <>
                            {allDayItems.length > 0 && (
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: timedItems.length > 0 ? 6 : 0 }}>
                                {allDayItems.map((e) => (
                                  <AllDayChip key={e.id} e={e} onEdit={openEditEvent} onEditBirthday={openEditBirthday} />
                                ))}
                              </div>
                            )}
                            {timedItems.length > 0 && (
                              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {timedItems.map((e) => (
                                  <EventRow key={e.id} e={e} onRemove={removeEvent} onEdit={openEditEvent} onEditBirthday={openEditBirthday} onRequestRemove={requestRemoveEvent} />
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}

                {agendaView === "maand" && (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 4 }}>
                      {WEEKDAYS_SHORT.map((w) => (
                        <div key={w} style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textFaint, fontWeight: 600, textAlign: "center", padding: "4px 0" }}>
                          {w}
                        </div>
                      ))}
                    </div>
                    {monthGrid(cursorD).map((week, wi) => (
                      <div key={wi} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
                        {week.map((d) => {
                          const iso = toISO(d);
                          const inMonth = d.getMonth() === cursorD.getMonth();
                          const isToday = iso === toISO(new Date());
                          const isSelected = iso === selectedDay;
                          const dayItems = getDayItems(iso);
                          const owners = [...new Set(dayItems.filter((e) => !e.isBirthday && !e.isHoliday).map((e) => e.owner))];
                          const hasBirthday = dayItems.some((e) => e.isBirthday);
                          const hasHoliday = dayItems.some((e) => e.isHoliday);
                          return (
                            <button
                              key={iso}
                              onClick={() => setSelectedDay(iso)}
                              style={{
                                border: "none",
                                background: isSelected ? theme.bg : "transparent",
                                borderRadius: 10,
                                padding: "7px 0 5px",
                                margin: 1,
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: 3,
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: FONT_BODY,
                                  fontSize: 13,
                                  fontWeight: isToday ? 700 : 500,
                                  color: isSelected ? "#fff" : inMonth ? (isToday ? theme.bg : "#1E2A38") : "#C7CFD8",
                                }}
                              >
                                {d.getDate()}
                              </span>
                              <span style={{ display: "flex", gap: 2, height: 4 }}>
                                {hasBirthday && (
                                  <span
                                    style={{
                                      width: 4,
                                      height: 4,
                                      borderRadius: 999,
                                      background: isSelected ? "#fff" : BIRTHDAY_COLOR.bg,
                                    }}
                                  />
                                )}
                                {hasHoliday && (
                                  <span
                                    style={{
                                      width: 4,
                                      height: 4,
                                      borderRadius: 999,
                                      background: isSelected ? "#fff" : HOLIDAY_COLOR.bg,
                                    }}
                                  />
                                )}
                                {owners.slice(0, 3).map((o) => (
                                  <span
                                    key={o}
                                    style={{
                                      width: 4,
                                      height: 4,
                                      borderRadius: 999,
                                      background: isSelected ? "#fff" : (OWNER_COLORS[o] || OWNER_COLORS.Samen).bg,
                                    }}
                                  />
                                ))}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ))}

                    <div style={{ marginTop: 16 }}>
                      <DayList
                        dateISO={selectedDay}
                        items={getDayItems(selectedDay)}
                        onRemove={removeEvent}
                        onEdit={openEditEvent}
                        onEditBirthday={openEditBirthday}
                        onRequestRemove={requestRemoveEvent}
                        onAdd={() => openAddEvent(selectedDay)}
                      />
                    </div>
                  </>
                )}

            {showAddEvent ? (
              <div
                onClick={closeEventForm}
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(15,42,74,0.45)",
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "center",
                  zIndex: 30,
                  padding: 16,
                }}
              >
              <div
                onClick={(ev) => ev.stopPropagation()}
                style={{ background: "#fff", borderRadius: 16, padding: 16, border: `1px solid ${THEME.border}`, width: "100%", maxHeight: "88%", overflowY: "auto", boxShadow: "0 -12px 40px rgba(15,42,74,0.3)" }}
              >
                {editingId || editingBirthdayId ? (
                  <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, letterSpacing: 0.3, marginBottom: 12, textTransform: "uppercase" }}>
                    {eventFormType === "afspraak" ? "Afspraak bewerken" : "Verjaardag bewerken"}
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 18, marginBottom: 14 }}>
                    {[
                      { key: "afspraak", label: "Nieuwe afspraak" },
                      { key: "verjaardag", label: "Verjaardag" },
                    ].map((t) => {
                      const active = eventFormType === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setEventFormType(t.key)}
                          style={{ display: "flex", alignItems: "center", gap: 7, background: "none", border: "none", cursor: "pointer", padding: 0 }}
                        >
                          <span
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 999,
                              border: active ? `5px solid ${theme.bg}` : "2px solid #C7CFD8",
                              background: "#fff",
                              boxSizing: "border-box",
                              display: "inline-block",
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: 600, color: active ? "#1E2A38" : THEME.textMuted }}>
                            {t.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {eventFormType === "afspraak" ? (
                  <>
                    <input
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                      placeholder="Wat staat er te gebeuren?"
                      style={{ ...inputStyle, width: "100%", marginBottom: 8 }}
                    />
                    <div style={{ marginBottom: 10 }}>
                      <DateField value={newEvent.date} onChange={(v) => setNewEvent({ ...newEvent, date: v })} onOpen={openDatePicker} />
                    </div>
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                        T/m (optioneel, voor meerdaagse afspraken zoals vakanties)
                      </div>
                      <DateField value={newEvent.endDate} onChange={(v) => setNewEvent({ ...newEvent, endDate: v })} onOpen={openDatePicker} />
                    </div>

                    <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, cursor: "pointer" }}>
                      <button
                        type="button"
                        onClick={() => setNewEvent({ ...newEvent, allDay: !newEvent.allDay })}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          border: newEvent.allDay ? "none" : "2px solid #C7CFD8",
                          background: newEvent.allDay ? theme.bg : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {newEvent.allDay && <Check size={13} color="#fff" strokeWidth={3} />}
                      </button>
                      <span style={{ fontFamily: FONT_BODY, fontSize: 14, color: "#1E2A38" }}>Hele dag</span>
                    </label>

                    {!newEvent.allDay && (
                      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginBottom: 10 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                            Begintijd
                          </div>
                          <TimeSelect value={newEvent.time} onChange={(v) => setNewEvent({ ...newEvent, time: v })} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                            Eindtijd
                          </div>
                          <TimeSelect value={newEvent.endTime} onChange={(v) => setNewEvent({ ...newEvent, endTime: v })} />
                        </div>
                      </div>
                    )}

                    <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                      {["Emile", "Emily", "Samen"].map((o) => {
                        const c = OWNER_COLORS[o];
                        const active = newEvent.owner === o;
                        return (
                          <button
                            key={o}
                            onClick={() => setNewEvent({ ...newEvent, owner: o })}
                            style={{
                              fontFamily: FONT_BODY,
                              fontWeight: 600,
                              fontSize: 12,
                              padding: "7px 12px",
                              borderRadius: 999,
                              border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                              background: active ? c.bg : "#fff",
                              color: active ? c.text : THEME.textMuted,
                              cursor: "pointer",
                            }}
                          >
                            {o}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 4 }}>
                      Herhalen
                    </div>
                    <div style={{ display: "flex", gap: 6, marginBottom: 10, overflowX: "auto", paddingBottom: 2 }}>
                      {[
                        { key: "none", label: "Niet herhalen" },
                        { key: "week", label: "Wekelijks" },
                        { key: "2week", label: "Elke 2 weken" },
                        { key: "4week", label: "Elke 4 weken" },
                        { key: "month", label: "Maandelijks" },
                      ].map((r) => {
                        const active = (newEvent.repeat || "none") === r.key;
                        return (
                          <button
                            key={r.key}
                            onClick={() => setNewEvent({ ...newEvent, repeat: r.key })}
                            style={{
                              flexShrink: 0,
                              fontFamily: FONT_BODY,
                              fontWeight: 600,
                              fontSize: 12,
                              padding: "7px 12px",
                              borderRadius: 999,
                              border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                              background: active ? THEME.text : "#fff",
                              color: active ? "#fff" : THEME.textMuted,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {r.label}
                          </button>
                        );
                      })}
                    </div>

                    {(data.favoriteLocations || []).length > 0 && (
                      <div style={{ display: "flex", gap: 6, marginBottom: 8, overflowX: "auto", paddingBottom: 2 }}>
                        {data.favoriteLocations.map((fav) => (
                          <button
                            key={fav.id}
                            onClick={() => setNewEvent({ ...newEvent, location: fav.address })}
                            style={{
                              flexShrink: 0,
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                              background: "#FFF9EC",
                              border: `1px solid ${BIRTHDAY_COLOR.bg}55`,
                              borderRadius: 999,
                              padding: "5px 9px",
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <Star size={11} color={BIRTHDAY_COLOR.bg} fill={BIRTHDAY_COLOR.bg} />
                            <span style={{ fontFamily: FONT_BODY, fontSize: 12, color: "#1E2A38", fontWeight: 500 }}>{fav.label}</span>
                            <span
                              role="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                removeFavoriteLocation(fav.id);
                              }}
                              style={{ display: "flex", alignItems: "center", color: "#C7CFD8" }}
                            >
                              <X size={11} />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <input
                      value={newEvent.location}
                      onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                      placeholder="Locatie (optioneel)"
                      style={{ ...inputStyle, width: "100%", marginBottom: 6 }}
                    />

                    {newEvent.location.trim() && (
                      <div style={{ marginBottom: 10 }}>
                        {showSaveLocation ? (
                          <div style={{ display: "flex", gap: 6 }}>
                            <input
                              value={newLocationLabel}
                              onChange={(e) => setNewLocationLabel(e.target.value)}
                              placeholder="Naam, bijv. Thuis"
                              autoFocus
                              style={{ ...inputStyle, flex: 1, fontSize: 12, padding: "6px 10px" }}
                            />
                            <button
                              onClick={() => {
                                addFavoriteLocation(newLocationLabel, newEvent.location);
                                setShowSaveLocation(false);
                                setNewLocationLabel("");
                              }}
                              disabled={!newLocationLabel.trim()}
                              style={{ ...smallBtn, background: BIRTHDAY_COLOR.bg, fontSize: 12, padding: "6px 10px", opacity: newLocationLabel.trim() ? 1 : 0.5 }}
                            >
                              Opslaan
                            </button>
                            <button
                              onClick={() => {
                                setShowSaveLocation(false);
                                setNewLocationLabel("");
                              }}
                              style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}`, fontSize: 12, padding: "6px 10px" }}
                            >
                              Annuleren
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setShowSaveLocation(true)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              background: "none",
                              border: "none",
                              color: THEME.textMuted,
                              fontFamily: FONT_BODY,
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            <Star size={12} /> Opslaan als favoriet
                          </button>
                        )}
                      </div>
                    )}

                    <textarea
                      value={newEvent.notes}
                      onChange={(e) => setNewEvent({ ...newEvent, notes: e.target.value })}
                      placeholder="Notities (optioneel)"
                      rows={3}
                      style={{ ...inputStyle, width: "100%", marginBottom: 10, resize: "vertical", fontFamily: FONT_BODY }}
                    />

                    {!newEvent.title.trim() && (
                      <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: "#C8272A", marginBottom: 8 }}>
                        Vul een titel in om op te slaan.
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={saveEvent}
                        disabled={!newEvent.title.trim() || !newEvent.date}
                        style={{
                          ...smallBtn,
                          background: theme.bg,
                          flex: 1,
                          opacity: !newEvent.title.trim() || !newEvent.date ? 0.5 : 1,
                          cursor: !newEvent.title.trim() || !newEvent.date ? "not-allowed" : "pointer",
                        }}
                      >
                        {editingId ? "Wijzigingen opslaan" : "Afspraak opslaan"}
                      </button>
                      <button
                        onClick={closeEventForm}
                        style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                      >
                        Annuleren
                      </button>
                    </div>
                    {editingId && (
                      <>
                        {newEvent.repeat !== "none" && confirmDeleteChoice ? (
                          <div style={{ marginTop: 8, background: "#FFF4F0", border: "1px solid #F3C9BC", borderRadius: 10, padding: 10 }}>
                            <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: "#8A3B1F", marginBottom: 8 }}>
                              Dit is een herhalende afspraak. Wat wil je verwijderen?
                            </div>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                onClick={() => removeEventOccurrence(editingId, deleteTargetDate)}
                                style={{ ...smallBtn, background: "#C8272A", flex: 1, fontSize: 12, padding: "8px 10px" }}
                              >
                                Alleen deze
                              </button>
                              <button
                                onClick={() => removeEvent(editingId)}
                                style={{ ...smallBtn, background: "#C8272A", flex: 1, fontSize: 12, padding: "8px 10px" }}
                              >
                                Hele reeks
                              </button>
                              <button
                                onClick={() => setConfirmDeleteChoice(false)}
                                style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}`, fontSize: 12, padding: "8px 10px" }}
                              >
                                Annuleren
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() =>
                              newEvent.repeat !== "none"
                                ? setConfirmDeleteChoice(true)
                                : requestRemoveEvent({ id: editingId, title: newEvent.title })
                            }
                            style={{
                              marginTop: 8,
                              width: "100%",
                              background: "none",
                              border: "none",
                              color: "#C8272A",
                              fontFamily: FONT_BODY,
                              fontSize: 13,
                              fontWeight: 600,
                              cursor: "pointer",
                              padding: 6,
                            }}
                          >
                            Afspraak verwijderen
                          </button>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <input
                      value={newBirthday.name}
                      onChange={(e) => setNewBirthday({ ...newBirthday, name: e.target.value })}
                      placeholder="Naam"
                      style={{ ...inputStyle, width: "100%", marginBottom: 8 }}
                    />
                    <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                      <select
                        value={newBirthday.day}
                        onChange={(e) => setNewBirthday({ ...newBirthday, day: e.target.value })}
                        style={{ ...inputStyle, flex: 1 }}
                      >
                        <option value="" disabled>
                          Dag
                        </option>
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newBirthday.month}
                        onChange={(e) => setNewBirthday({ ...newBirthday, month: e.target.value })}
                        style={{ ...inputStyle, flex: 1.4 }}
                      >
                        <option value="" disabled>
                          Maand
                        </option>
                        {MONTHS_FULL.map((m, i) => (
                          <option key={m} value={i + 1}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <input
                        value={newBirthday.year}
                        onChange={(e) => setNewBirthday({ ...newBirthday, year: e.target.value.replace(/\D/g, "") })}
                        placeholder="Jaar"
                        inputMode="numeric"
                        style={{ ...inputStyle, flex: 1 }}
                      />
                    </div>
                    {!newBirthday.name.trim() && (
                      <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: "#C8272A", marginBottom: 8 }}>
                        Vul een naam in om op te slaan.
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={saveBirthday}
                        disabled={!newBirthday.name.trim() || !newBirthday.day || !newBirthday.month}
                        style={{
                          ...smallBtn,
                          flex: 1,
                          background: "#D9A02A",
                          opacity: !newBirthday.name.trim() || !newBirthday.day || !newBirthday.month ? 0.5 : 1,
                          cursor: !newBirthday.name.trim() || !newBirthday.day || !newBirthday.month ? "not-allowed" : "pointer",
                        }}
                      >
                        {editingBirthdayId ? "Wijzigingen opslaan" : "Verjaardag opslaan"}
                      </button>
                      <button
                        onClick={closeEventForm}
                        style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                      >
                        Annuleren
                      </button>
                    </div>
                    {editingBirthdayId && (
                      <button
                        onClick={() => removeBirthday(editingBirthdayId)}
                        style={{
                          marginTop: 8,
                          width: "100%",
                          background: "none",
                          border: "none",
                          color: "#C8272A",
                          fontFamily: FONT_BODY,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: "pointer",
                          padding: 6,
                        }}
                      >
                        Verjaardag verwijderen
                      </button>
                    )}
                  </>
                )}
              </div>
              </div>
            ) : (
              <button
                onClick={() => openAddEvent(agendaView === "maand" ? selectedDay : cursorDate)}
                style={{
                  marginTop: 14,
                  width: "100%",
                  padding: "12px",
                  borderRadius: 12,
                  border: "1px dashed #B8C2CC",
                  background: "#fff",
                  color: THEME.textMuted,
                  fontFamily: FONT_BODY,
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Plus size={15} /> Afspraak toevoegen
              </button>
            )}
          </>
        )}
      </div>

      {tab === "boodschappen" && (
        <div style={{ position: "absolute", bottom: 62, left: 12, right: 12 }}>
          <div style={{ display: "flex", gap: 8, background: "#fff", padding: 8, borderRadius: 14, boxShadow: "0 -2px 12px rgba(15,42,74,0.10)" }}>
            <input
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addItem()}
              placeholder={`Toevoegen aan ${activeStore}...`}
              style={{ ...inputStyle, flex: 1, border: "none", background: THEME.bg }}
            />
            <button
              onClick={openPaste}
              aria-label="Recept plakken"
              style={{ ...smallBtn, background: "#fff", color: theme.bg, border: `1px solid ${theme.bg}`, width: 44, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <ClipboardPaste size={18} />
            </button>
            <button onClick={addItem} style={{ ...smallBtn, background: theme.bg, width: 44, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Plus size={18} />
            </button>
          </div>
        </div>
      )}

      <div style={tabBar}>
        <button
          onClick={() => setTab("home")}
          style={tabBtn(tab === "home", theme.bg)}
        >
          <Home size={16} />
          <span>Home</span>
        </button>
        <button
          onClick={() => setTab("boodschappen")}
          style={tabBtn(tab === "boodschappen", theme.bg)}
        >
          <ShoppingCart size={16} />
          <span>Boodschappen</span>
        </button>
        <button
          onClick={() => setTab("eten")}
          style={tabBtn(tab === "eten", theme.bg)}
        >
          <UtensilsCrossed size={15} />
          <span>Eten</span>
        </button>
        <button
          onClick={() => setTab("klantkaarten")}
          style={tabBtn(tab === "klantkaarten", theme.bg)}
        >
          <CreditCard size={16} />
          <span>Klantkaarten</span>
        </button>
        <button
          onClick={() => setTab("agenda")}
          style={tabBtn(tab === "agenda", theme.bg)}
        >
          <Calendar size={16} />
          <span>Agenda</span>
        </button>
        <button
          onClick={() => setTab("taken")}
          style={tabBtn(tab === "taken", theme.bg)}
        >
          <ListChecks size={16} />
          <span>Taken</span>
        </button>
      </div>

      {openCardId &&
        (() => {
          const c = data.cards.find((x) => x.id === openCardId);
          if (!c) return null;
          return (
            <div
              onClick={() => setOpenCardId(null)}
              style={{
                position: "absolute",
                inset: 0,
                background: c.color,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: 32,
                zIndex: 20,
              }}
            >
              <button
                onClick={(ev) => {
                  ev.stopPropagation();
                  setOpenCardId(null);
                }}
                style={{
                  position: "absolute",
                  top: 20,
                  right: 20,
                  background: readableTextOn(c.color) === "#FFFFFF" ? "rgba(255,255,255,0.2)" : "rgba(15,42,74,0.12)",
                  border: "none",
                  borderRadius: 999,
                  width: 34,
                  height: 34,
                  color: readableTextOn(c.color),
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} />
              </button>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, color: readableTextOn(c.color), marginBottom: 6, textAlign: "center" }}>
                {c.store}
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 17, letterSpacing: 2, color: readableTextOn(c.color), opacity: 0.9, marginBottom: 28 }}>
                {c.number}
              </div>
              <div
                onClick={(ev) => ev.stopPropagation()}
                style={{ background: "#fff", borderRadius: 12, padding: "18px 16px", width: "100%", cursor: "default" }}
              >
                <Barcode128 value={c.number} height={90} />
              </div>
              <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: readableTextOn(c.color), opacity: 0.75, marginTop: 24 }}>
                Tik ergens om te sluiten
              </div>
            </div>
          );
        })()}

      {showImport && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: THEME.bg,
            display: "flex",
            flexDirection: "column",
            zIndex: 30,
          }}
        >
          <div style={{ padding: "20px 18px 12px", borderBottom: `1px solid ${THEME.border}`, background: "#fff" }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, color: THEME.text, marginBottom: 4 }}>
              Agenda importeren
            </div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted }}>
              {importFileName} · {importParsed.length} items gevonden
            </div>
          </div>

          <div style={{ padding: "12px 18px", background: "#fff", borderBottom: `1px solid ${THEME.border}` }}>
            <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textMuted, fontWeight: 600, marginBottom: 6 }}>
              Toewijzen aan
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {["Emile", "Emily", "Samen"].map((o) => {
                const c = OWNER_COLORS[o];
                const active = importOwner === o;
                return (
                  <button
                    key={o}
                    onClick={() => setImportOwner(o)}
                    style={{
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      fontSize: 12,
                      padding: "7px 12px",
                      borderRadius: 999,
                      border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                      background: active ? c.bg : "#fff",
                      color: active ? c.text : THEME.textMuted,
                      cursor: "pointer",
                    }}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px 18px" }}>
            {importParsed.length === 0 ? (
              <div style={{ fontFamily: FONT_BODY, color: THEME.textFaint, fontSize: 14, padding: "24px 4px" }}>
                Geen afspraken gevonden in dit bestand.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {importParsed.map((ev, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      background: "#fff",
                      borderRadius: 12,
                      padding: "10px 12px",
                      border: `1px solid ${THEME.border}`,
                    }}
                  >
                    <button
                      onClick={() => setImportSelected({ ...importSelected, [i]: !importSelected[i] })}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        border: importSelected[i] ? "none" : "2px solid #C7CFD8",
                        background: importSelected[i] ? theme.bg : "transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      {importSelected[i] && <Check size={13} color="#fff" strokeWidth={3} />}
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: "#1E2A38", fontWeight: 500 }}>{ev.title}</div>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginTop: 2 }}>
                        {ev.date.startsWith("1604-")
                          ? `${Number(ev.date.slice(8, 10))} ${MONTHS_FULL[Number(ev.date.slice(5, 7)) - 1]}`
                          : dayLabel(ev.date)}
                        {ev.allDay ? " · hele dag" : ev.time ? ` · ${ev.time}` : ""}
                        {ev.repeat !== "none" ? ` · ${REPEAT_LABELS[ev.repeat]}` : ""}
                      </div>
                      {importMode !== "holidays" && (
                        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                          {[
                            { key: "afspraak", label: "Afspraak" },
                            { key: "verjaardag", label: "Verjaardag" },
                          ].map((t) => {
                            const active = importAsType[i] === t.key;
                            return (
                              <button
                                key={t.key}
                                onClick={() => setImportAsType({ ...importAsType, [i]: t.key })}
                                style={{
                                  fontFamily: FONT_BODY,
                                  fontWeight: 600,
                                  fontSize: 11,
                                  padding: "3px 9px",
                                  borderRadius: 999,
                                  border: active ? "none" : `1px solid ${THEME.borderStrong}`,
                                  background: active ? (t.key === "verjaardag" ? BIRTHDAY_COLOR.bg : theme.bg) : "#fff",
                                  color: active ? "#fff" : THEME.textMuted,
                                  cursor: "pointer",
                                }}
                              >
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: "12px 18px 20px", background: "#fff", borderTop: `1px solid ${THEME.border}`, display: "flex", gap: 8 }}>
            <button
              onClick={confirmImport}
              style={{ ...smallBtn, background: theme.bg, flex: 1 }}
            >
              {Object.values(importSelected).filter(Boolean).length} items importeren
            </button>
            <button onClick={cancelImport} style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}>
              Annuleren
            </button>
          </div>
        </div>
      )}

      {confirmRemoveEvent && (
        <div
          onClick={() => setConfirmRemoveEvent(null)}
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(15,42,74,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 40,
            padding: 24,
          }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{ background: "#fff", borderRadius: 16, padding: 20, width: "100%", maxWidth: 320, boxShadow: "0 12px 40px rgba(15,42,74,0.3)" }}
          >
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 17, color: THEME.text, marginBottom: 6 }}>
              Afspraak verwijderen?
            </div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: THEME.textMuted, marginBottom: 18 }}>
              Weet je zeker dat je "{confirmRemoveEvent.title}" wilt verwijderen?
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={confirmRemoveNow} style={{ ...smallBtn, background: "#C8272A", flex: 1 }}>
                Verwijderen
              </button>
              <button
                onClick={() => setConfirmRemoveEvent(null)}
                style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}`, flex: 1 }}
              >
                Annuleren
              </button>
            </div>
          </div>
        </div>
      )}

      {pasteOpen && (
        <div
          onClick={closePaste}
          style={{ position: "absolute", inset: 0, background: "rgba(15,42,74,0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 45 }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{ background: "#fff", borderRadius: "16px 16px 0 0", padding: 16, width: "100%", maxWidth: 480, maxHeight: "88%", display: "flex", flexDirection: "column", boxShadow: "0 -12px 40px rgba(15,42,74,0.3)", boxSizing: "border-box" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 700, color: THEME.text }}>
                {pasteRows ? "Wat heb je nodig?" : "Recept plakken"}
              </div>
              <button onClick={closePaste} aria-label="Sluiten" style={{ background: "none", border: "none", cursor: "pointer", color: THEME.textMuted, display: "flex", padding: 4 }}>
                <X size={18} />
              </button>
            </div>

            {!pasteRows && (
              <>
                <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: THEME.textMuted, marginBottom: 8 }}>
                  Plak de ingrediënten, één per regel. Op je iPhone kun je tekst uit een foto kopiëren met Live Text.
                </div>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"400 g kipfilet\n1 ui\n2 el olijfolie"}
                  rows={9}
                  style={{ ...inputStyle, width: "100%", resize: "none", marginBottom: 12, lineHeight: 1.4 }}
                />
                <button
                  onClick={readPastedRecipe}
                  disabled={!pasteText.trim()}
                  style={{ ...smallBtn, background: theme.bg, width: "100%", opacity: pasteText.trim() ? 1 : 0.5 }}
                >
                  Verder
                </button>
              </>
            )}

            {pasteRows && (
              <>
                {pasteRows.length === 0 && (
                  <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: THEME.textMuted, padding: "12px 0" }}>
                    Ik kon hier geen ingrediënten in vinden.
                  </div>
                )}
                {pasteRows.length > 0 && (
                  <>
                    {pasteRows.some((r) => !r.store) && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                        <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, fontWeight: 600, whiteSpace: "nowrap" }}>
                          Zonder winkel naar:
                        </div>
                        <select
                          value=""
                          onChange={(e) => {
                            const v = e.target.value;
                            if (!v) return;
                            setPasteRows((rows) => rows.map((r) => (r.store ? r : { ...r, store: v })));
                          }}
                          style={{ ...inputStyle, flex: 1, minWidth: 0, padding: "6px 8px", fontSize: 13 }}
                        >
                          <option value="">Kies winkel…</option>
                          {data.stores.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div style={{ overflowY: "auto", flex: 1, minHeight: 0, marginBottom: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                      {pasteRows.map((r) => (
                        <div
                          key={r.id}
                          style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", border: `1px solid ${THEME.borderStrong}`, borderRadius: 10, opacity: r.checked ? 1 : 0.5 }}
                        >
                          <input
                            type="checkbox"
                            checked={r.checked}
                            onChange={(e) => updatePasteRow(r.id, { checked: e.target.checked })}
                            style={{ width: 18, height: 18, flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <input
                              value={r.text}
                              onChange={(e) => updatePasteRow(r.id, { text: e.target.value })}
                              style={{ ...inputStyle, width: "100%", padding: "4px 6px", fontSize: 14, border: "none", background: "transparent", fontWeight: 600 }}
                            />
                            {r.amount && (
                              <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, padding: "0 6px" }}>{r.amount}</div>
                            )}
                          </div>
                          <select
                            value={r.store}
                            onChange={(e) => updatePasteRow(r.id, { store: e.target.value, remembered: false })}
                            style={{
                              ...inputStyle,
                              width: 118,
                              flexShrink: 0,
                              padding: "6px 8px",
                              fontSize: 13,
                              borderColor: r.checked && !r.store ? THEME.accentDeep : THEME.borderStrong,
                            }}
                          >
                            <option value="">Winkel…</option>
                            {data.stores.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    {(() => {
                      const missing = pasteRows.filter((r) => r.checked && !r.store).length;
                      const ready = pasteRows.filter((r) => r.checked && r.store && r.text.trim()).length;
                      return (
                        <>
                          {missing > 0 && (
                            <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: THEME.textMuted, marginBottom: 8 }}>
                              Kies nog een winkel bij {missing} {missing === 1 ? "item" : "items"}, of haal het vinkje weg.
                            </div>
                          )}
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              onClick={confirmPasteToGroceries}
                              disabled={missing > 0 || ready === 0}
                              style={{ ...smallBtn, background: theme.bg, flex: 1, opacity: missing > 0 || ready === 0 ? 0.5 : 1 }}
                            >
                              Zet {ready} op de lijst
                            </button>
                            <button
                              onClick={() => setPasteRows(null)}
                              style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                            >
                              Terug
                            </button>
                          </div>
                        </>
                      );
                    })()}
                  </>
                )}
                {pasteRows.length === 0 && (
                  <button onClick={() => setPasteRows(null)} style={{ ...smallBtn, background: theme.bg, width: "100%" }}>
                    Terug
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {datePicker && (
        <div
          onClick={closeDatePicker}
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(15,42,74,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
            padding: 24,
          }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{ background: "#fff", borderRadius: 16, padding: 16, width: "100%", maxWidth: 320, boxShadow: "0 12px 40px rgba(15,42,74,0.3)" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <button
                onClick={() => setDatePickerCursor(new Date(datePickerCursor.getFullYear(), datePickerCursor.getMonth() - 1, 1))}
                style={navArrow}
              >
                ‹
              </button>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 600, color: THEME.text, textTransform: "capitalize" }}>
                {MONTHS_FULL[datePickerCursor.getMonth()]} {datePickerCursor.getFullYear()}
              </div>
              <button
                onClick={() => setDatePickerCursor(new Date(datePickerCursor.getFullYear(), datePickerCursor.getMonth() + 1, 1))}
                style={navArrow}
              >
                ›
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 4 }}>
              {WEEKDAYS_SHORT.map((w) => (
                <div key={w} style={{ fontFamily: FONT_BODY, fontSize: 11, color: THEME.textFaint, fontWeight: 600, textAlign: "center", padding: "4px 0" }}>
                  {w}
                </div>
              ))}
            </div>
            {monthGrid(datePickerCursor).map((week, wi) => (
              <div key={wi} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
                {week.map((d) => {
                  const iso = toISO(d);
                  const inMonth = d.getMonth() === datePickerCursor.getMonth();
                  const isToday = iso === toISO(new Date());
                  const isSelected = iso === datePicker.value;
                  return (
                    <button
                      key={iso}
                      onClick={() => {
                        datePicker.onChange(iso);
                        closeDatePicker();
                      }}
                      style={{
                        border: "none",
                        background: isSelected ? theme.bg : "transparent",
                        borderRadius: 10,
                        padding: "9px 0",
                        margin: 1,
                        cursor: "pointer",
                        fontFamily: FONT_BODY,
                        fontSize: 13,
                        fontWeight: isToday ? 700 : 500,
                        color: isSelected ? "#fff" : inMonth ? (isToday ? theme.bg : THEME.text) : THEME.textFaint,
                      }}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button
                onClick={() => {
                  datePicker.onChange(toISO(new Date()));
                  closeDatePicker();
                }}
                style={{ ...smallBtn, background: theme.bg, flex: 1 }}
              >
                Vandaag
              </button>
              {datePicker.value && (
                <button
                  onClick={() => {
                    datePicker.onChange("");
                    closeDatePicker();
                  }}
                  style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
                >
                  Verwijderen
                </button>
              )}
              <button
                onClick={closeDatePicker}
                style={{ ...smallBtn, background: "#fff", color: THEME.textMuted, border: `1px solid ${THEME.borderStrong}` }}
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

  );
}

const FONT_DISPLAY = "'Epilogue', system-ui, sans-serif";
const FONT_BODY = "'Manrope', system-ui, sans-serif";
const FONT_MONO = "'IBM Plex Mono', monospace";

const shell = {
  width: "100%",
  maxWidth: 420,
  height: "100dvh",
  margin: "0 auto",
  background: THEME.bg,
  display: "flex",
  flexDirection: "column",
  position: "relative",
  overflow: "hidden",
  fontFamily: FONT_BODY,
  color: THEME.text,
};

const header = {
  background: THEME.headerBg,
  padding: "20px 18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  color: THEME.headerText,
};

const headerTitle = {
  fontFamily: FONT_DISPLAY,
  fontSize: 20,
  fontWeight: 600,
  letterSpacing: "-0.01em",
  color: THEME.headerText,
  margin: 0,
};

const headerSub = {
  fontFamily: FONT_BODY,
  fontSize: 12,
  color: THEME.headerTextMuted,
};

const tabBar = {
  position: "absolute",
  bottom: 0,
  left: 0,
  right: 0,
  height: 62,
  background: THEME.surface,
  borderTop: `1px solid ${THEME.border}`,
  display: "flex",
};

const tabBtn = (active, themeColor = THEME.accentDeep) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 2,
  background: "none",
  border: "none",
  color: active ? themeColor : THEME.textFaint,
  fontFamily: FONT_BODY,
  fontSize: 8.5,
  fontWeight: 700,
  cursor: "pointer",
  whiteSpace: "nowrap",
  padding: "0 1px",
});

const inputStyle = {
  fontFamily: FONT_BODY,
  fontSize: 14,
  padding: "10px 12px",
  borderRadius: THEME.radius,
  border: `1px solid ${THEME.borderStrong}`,
  background: THEME.surface,
  color: THEME.text,
  outline: "none",
  boxSizing: "border-box",
};

const smallBtn = {
  fontFamily: FONT_BODY,
  fontWeight: 700,
  fontSize: 13,
  padding: "10px 16px",
  borderRadius: THEME.radius,
  border: "none",
  background: THEME.accentDeep,
  color: "#FFFFFF",
  cursor: "pointer",
};

const secondaryBtn = {
  ...smallBtn,
  background: "transparent",
  border: `1px solid ${THEME.accentDeep}`,
  color: THEME.accentDeep,
};

const navArrow = {
  width: 32,
  height: 32,
  borderRadius: 999,
  border: `1px solid ${THEME.borderStrong}`,
  background: THEME.surface,
  color: THEME.textMuted,
  fontSize: 18,
  lineHeight: 1,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const card = {
  background: THEME.surface,
  border: `1px solid ${THEME.border}`,
  borderRadius: THEME.radiusLg,
  padding: 14,
  boxShadow: THEME.shadowSm,
};

const sectionLabel = {
  fontFamily: FONT_BODY,
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: THEME.textMuted,
};
