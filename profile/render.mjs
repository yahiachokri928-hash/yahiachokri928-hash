import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import sharp from "sharp";
import * as icons from "simple-icons";

const simpleIcons = icons;

const require = createRequire(import.meta.url);
const subsetFont = require("subset-font");

const root = process.cwd();
const config = JSON.parse(await fs.readFile(path.join(root, "profile/config.json"), "utf8"));
let data;
let sample = true;
try {
  data = JSON.parse(await fs.readFile(path.join(root, "profile/data/github.json"), "utf8"));
  sample = data.sample !== false;
} catch {
  data = {
    sample: true,
    stats: { commits: 184, pullRequests: 42, issues: 31, stars: 18, repositories: 12, followers: 9 },
    calendar: [],
    totalContributions: 184,
    currentStreak: 7,
    longestStreak: 23,
    longestStreakStart: "2025-08-04",
    longestStreakEnd: "2025-08-26",
    languages: [
      { name: "JavaScript", size: 34, color: "#f1e05a" },
      { name: "TypeScript", size: 26, color: "#3178c6" },
      { name: "Dart", size: 20, color: "#00b4ab" },
      { name: "Java", size: 12, color: "#b07219" },
      { name: "PHP", size: 8, color: "#777bb4" }
    ]
  };
}

const palette = {
  light: { card:"#FBF3EC", border:"#EAD3CC", text:"#1E0B0C", secondary:"#7A5E5A", squares:["#F1E2DD","#F7C6BF","#F08A80","#E1141A","#9A0B10"] },
  dark:  { card:"#140A0B", border:"#2E1A1C", text:"#FBF3EC", secondary:"#A98F8B", squares:["#24100F","#5A0D12","#9A1218","#E1141A","#FF5A5E"] }
};

const esc = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const hash = text => {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16).slice(-7).padStart(7,"0");
};

const fontSource = await fs.readFile(path.join(root, "profile/fonts/JetBrainsMono.ttf"));
const fontCache = new Map();
async function textStyle(text, weight = 400) {
  const key = `${weight}:${text}`;
  if (fontCache.has(key)) return fontCache.get(key);
  const subset = await subsetFont(fontSource, text, { targetFormat:"woff2", variationAxes:{ wght: weight }, noHinting:true });
  const base64 = subset.toString("base64");
  const css = `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${weight};src:url(data:font/woff2;base64,${base64}) format('woff2')}`;
  fontCache.set(key, css);
  return css;
}

function svgShell(width, height, theme, body, fontText) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">\n` +
    `<defs><style>@font-facePlaceholder</style><style>\n` +
    `.pop{opacity:1;transform:none;transform-box:fill-box;transform-origin:center;animation:pop 12s ease-in-out infinite}.loop{opacity:1;transform:none}.pop g,.pop rect,.pop circle{transform-box:fill-box;transform-origin:center}@keyframes pop{0%,15%{opacity:0;transform:scale(.78)}20%,92%{opacity:1;transform:scale(1)}96%,100%{opacity:1;transform:scale(1)}}@media(prefers-reduced-motion:reduce){.pop,.loop,*{animation:none!important;opacity:1!important;transform:none!important}}</style></defs>\n` +
    `<rect width="${width}" height="${height}" rx="18" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>\n${body}</svg>`;
}

async function renderCard(name, width, height, themeName, bodyBuilder) {
  const theme = palette[themeName];
  const body = await bodyBuilder(theme);
  let svg = svgShell(width, height, theme, body);
  const chars = [...new Set(
    svg.replace(/<[^>]*>/g," ").replace(/@keyframes[^}]*/g," ")
  )].join("");
  let fontCss = "";
  const cardText = chars + "0123456789%:#->abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ .,-+&@/()'";
  fontCss = await textStyle(cardText);
  svg = svg.replace("@font-facePlaceholder", fontCss);
  svg = svg.replaceAll("font-family:'JetBrains Mono'", "font-family:'JetBrains Mono'");
  await fs.writeFile(path.join(root, `profile/cards/${name}-${themeName}.svg`), svg);
  return svg;
}

function popStyle(index, originX = 0, originY = 0) {
  return `class="pop" style="transform-box:fill-box;transform-origin:center;animation-delay:${(index % 24) * 0.025}s"`;
}

function iconMarkup(name, x, y, size, color) {
  const stackIcons = {
    "Java": `<path d="M7 18.5c-2.2-1.3-2.8-3.5-1.2-5.6 1.9-2.5 1.1-4.9-.7-7 3.7 1.4 5.1 4.2 3.5 6.7-1.2 2-.3 3.8 2.4 5.9M10.5 21.5c-4.6-.2-7.4-1.7-8.5-4.1 3.1 1.5 7 1.8 10.8.7 3.5-.9 6.1-2.8 7.7-5.6-.4 5.6-4.4 9-10 9ZM13.5 12.1c-1.2-2.2.4-4.4 2.2-5.9-.2 2.6 1.6 3.5 3 4.8-1.5 1.1-3.3 1.5-5.2 1.1Z" fill="${color}"/><path d="M8 5.2c.8-1.5 2.2-2.4 4.2-2.7M12 7.1c.8-1.4 2.1-2.2 3.8-2.5" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`,
    "Spring Boot": simpleIcons.siSpringboot,
    "PHP": simpleIcons.siPhp,
    "Symfony": simpleIcons.siSymfony,
    "Angular": simpleIcons.siAngular,
    "Vue.js": simpleIcons.siVuedotjs,
    "Node.js": simpleIcons.siNodedotjs,
    "Express": simpleIcons.siExpress,
    "Flutter": simpleIcons.siFlutter,
    "Kotlin": simpleIcons.siKotlin,
    "MySQL": simpleIcons.siMysql,
    "PostgreSQL": simpleIcons.siPostgresql,
    "MongoDB": simpleIcons.siMongodb,
    "Firebase": simpleIcons.siFirebase,
    "Docker": simpleIcons.siDocker,
    "Git": simpleIcons.siGit,
    "Instagram": `<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="${color}" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="${color}" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.2" fill="${color}"/>`,
    "GitHub": `<path fill="${color}" d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.71.5.1.68-.22.68-.49v-1.89c-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.86.09-.67.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.05 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.25 9.25 0 0 1 12 6.95c.85 0 1.69.12 2.48.34 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.92-2.34 4.78-4.57 5.04.36.32.68.94.68 1.9v2.81c0 .27.18.6.69.49A10.2 10.2 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"/>`,
    "LinkedIn": `<path fill="${color}" d="M5.3 8.7H2V22h3.3V8.7ZM3.65 7.1a1.93 1.93 0 1 0 0-3.86 1.93 1.93 0 0 0 0 3.86ZM22 14.35c0-4.03-2.15-5.9-5.02-5.9-2.31 0-3.35 1.27-3.93 2.16V8.7H9.75V22h3.3v-6.6c0-1.74.33-3.43 2.49-3.43 2.13 0 2.16 1.99 2.16 3.54V22H22v-7.65Z"/>`,
    "Email": `<rect x="2" y="4" width="20" height="16" rx="3" fill="none" stroke="${color}" stroke-width="2"/><path d="m3 6 9 7 9-7" fill="none" stroke="${color}" stroke-width="2"/>`
  };
  const explicit = stackIcons[name];
  if (typeof explicit === "string") {
    return `<g transform="translate(${x} ${y}) scale(${size/24})" style="transform-box:fill-box;transform-origin:center">${explicit}</g>`;
  }
  if (explicit?.path) {
    return `<g transform="translate(${x} ${y}) scale(${size/24})" fill="${color}" style="transform-box:fill-box;transform-origin:center"><path d="${explicit.path}"/></g>`;
  }
  const slug = name.toLowerCase().replace(/\./g, "dot").replace(/[^a-z0-9]/g, "");
  const key = "si" + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (!icon?.path) {
    return `<g transform="translate(${x} ${y}) scale(${size/24})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform-box:fill-box;transform-origin:center"><circle cx="12" cy="12" r="7"/><path d="M12 8v8M8 12h8"/></g>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${size/24})" fill="${color}" style="transform-box:fill-box;transform-origin:center"><path d="${icon.path}"/></g>`;
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => ((value = Math.imul(value ^ value >>> 15, 1 | value) ^ value) + 0x100000000) >>> 0;
}

async function header(theme, themeName) {
  themeName = themeName ?? (theme.card === "#140A0B" ? "dark" : "light");
  const photoPath = path.join(root, "profile/avatar.jpg");
  const size = 40;
  let pixels;
  try {
    const { data: raw } = await sharp(photoPath)
      .resize(size, size, { fit: "cover", position: "attention" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    pixels = { raw, width: size, height: size, channels: 3 };
  } catch {
    const rand = seededRandom(42);
    pixels = { raw: Buffer.alloc(size * size), width: size, height: size, channels: 1 };
    for (let i = 0; i < size * size; i++) pixels.raw[i] = 230 - (rand() % 160);
  }

  // Flood-fill neutral studio background from outer borders so bright face skin
  // and the enclosed white shirt collar are preserved as foreground.
  const bgMask = new Uint8Array(size * size);
  if (pixels.channels === 3) {
    const isBgCandidate = (idx) => {
      const r = pixels.raw[idx * 3], g = pixels.raw[idx * 3 + 1], b = pixels.raw[idx * 3 + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      return lum >= 165 && (r - b) < 20;
    };
    const queue = [];
    const enqueue = (idx) => {
      if (!bgMask[idx] && isBgCandidate(idx)) {
        bgMask[idx] = 1;
        queue.push(idx);
      }
    };
    for (let x = 0; x < size; x++) enqueue(x);
    for (let y = 0; y < size - 5; y++) {
      enqueue(y * size);
      enqueue(y * size + (size - 1));
    }
    while (queue.length) {
      const cur = queue.shift();
      const x = cur % size, y = Math.floor(cur / size);
      if (x > 0) enqueue(cur - 1);
      if (x + 1 < size) enqueue(cur + 1);
      if (y > 0) enqueue(cur - size);
      if (y + 1 < size) enqueue(cur + size);
    }
  }

  const touchesBg = (x, y) => (
    (x > 0 && bgMask[y * size + x - 1]) ||
    (x + 1 < size && bgMask[y * size + x + 1]) ||
    (y > 0 && bgMask[(y - 1) * size + x]) ||
    (y + 1 < size && bgMask[(y + 1) * size + x])
  );

  const art = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const idx = y * size + x;
    const r = pixels.channels === 3 ? pixels.raw[idx * 3] : pixels.raw[idx];
    const b = pixels.channels === 3 ? pixels.raw[idx * 3 + 2] : pixels.raw[idx];
    const lum = pixels.channels === 3
      ? Math.round(0.299 * r + 0.587 * pixels.raw[idx * 3 + 1] + 0.114 * b)
      : pixels.raw[idx];
    let fill;
    if (themeName === "dark") {
      if (bgMask[idx] || (pixels.channels === 1 && lum >= 220)) {
        fill = "#24100F";
      } else if (pixels.channels === 3 && touchesBg(x, y) && (r - b) < 15 && lum < 170) {
        // Avoid bright red anti-aliasing halos along dark hair/suit edges.
        fill = "#5A0D12";
      } else if (lum < 68) {
        fill = "#5A0D12";
      } else if (lum < 115) {
        fill = "#9A1218";
      } else if (lum < 155) {
        fill = "#E1141A";
      } else if (lum < 183) {
        fill = "#FF5A5E";
      } else {
        fill = "#FF9E9E";
      }
    } else {
      let shade;
      if (lum >= 220) shade = 0;
      else shade = lum < 75 ? 4 : lum < 115 ? 3 : lum < 165 ? 2 : 1;
      fill = theme.squares[shade];
    }
    art.push(`<rect ${popStyle(idx)} x="${38 + x * 7}" y="${28 + y * 7}" width="6" height="6" rx="1.5" fill="${fill}"/>`);
  }

  const font = {
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"]
  };
  const nameSquares = [];
  const letterCells = new Set();
  const gridX = 438, gridY = 34, square = 14, gap = 4;
  let cursor = 1;
  for (const char of config.name) {
    for (let sy = 0; sy < 7; sy++) for (let sx = 0; sx < 5; sx++) {
      if (font[char]?.[sy]?.[sx] === "1") {
        const gx = cursor + sx, gy = sy;
        letterCells.add(`${gx},${gy + 1}`);
        nameSquares.push(`<rect ${popStyle(gx + gy * 12)} x="${gridX + gx * (square + gap)}" y="${gridY + (gy + 1) * (square + gap)}" width="${square}" height="${square}" rx="2" fill="${themeName === "dark" ? "#FF5A5E" : "#E1141A"}"/>`);
      }
    }
    cursor += 7;
  }
  const cols = Math.max(35, cursor);
  const bgRand = seededRandom(1337);
  const background = [];
  for (let row = 0; row < 9; row++) for (let col = 0; col < cols; col++) {
    if (letterCells.has(`${col},${row}`)) continue;
    const roll = bgRand() % 10;
    const shade = roll < 5 ? 0 : roll < 8 ? 1 : 2;
    background.push(`<rect x="${gridX + col * (square + gap)}" y="${gridY + row * (square + gap)}" width="${square}" height="${square}" rx="2" fill="${theme.squares[shade]}" opacity="${themeName === "dark" ? ".42" : ".30"}"/>`);
  }
  return `<g font-family="JetBrains Mono">${art.join("")}${background.join("")}${nameSquares.join("")}
    <text ${popStyle(100)} x="438" y="230" fill="${theme.text}" font-size="20" font-weight="700">${esc(config.role)} | ${esc(config.subtitle)}</text>
    <text ${popStyle(101)} x="438" y="266" fill="${theme.text}" font-size="20">@${esc(config.username)}</text>
    <text ${popStyle(102)} x="438" y="298" fill="${theme.secondary}" font-size="16">${esc(config.location)}</text>
  </g>`;
}

async function about(theme) {
  const lines= config.about.map((message,i)=>{
    const head=i===0?" (HEAD -> main)":"";
    return {message:message+head,date:["2027-02","2025-11","2025-07","2024-09"][i]};
  });
  const out=[];
  out.push(`<text x="54" y="52" fill="${theme.text}" font-size="22" font-family="JetBrains Mono" font-weight="700">git log --graph --oneline</text>`);
  for(let i=0;i<lines.length;i++){
    const y=105+i*72;
    out.push(`<circle ${popStyle(i)} cx="74" cy="${y-8}" r="5" fill="${theme.squares[4]}"/>`);
    if(i<lines.length-1) out.push(`<line ${popStyle(i)} x1="74" y1="${y-3}" x2="74" y2="${y+64}" stroke="${theme.squares[3]}" stroke-width="3"/>`);
    out.push(`<text ${popStyle(i)} x="98" y="${y}" fill="${theme.squares[3]}" font-size="16" font-family="JetBrains Mono">${hash(lines[i].message)}</text>`);
    out.push(`<text ${popStyle(i)} x="205" y="${y}" fill="${theme.text}" font-size="17" font-family="JetBrains Mono">${esc(lines[i].message)}</text>`);
    out.push(`<text ${popStyle(i)} x="1130" y="${y}" fill="${theme.secondary}" font-size="15" font-family="JetBrains Mono">${lines[i].date}</text>`);
  }
  if(sample) out.push(`<text x="54" y="398" fill="${theme.secondary}" font-size="12" font-family="JetBrains Mono">Sample data</text>`);
  return out.join("");
}

async function stack(theme) {
  const out=[`<text x="54" y="48" fill="${theme.text}" font-size="22" font-family="JetBrains Mono" font-weight="700">STACK</text>`];
  config.stack.forEach((name,i)=>{
    const row=Math.floor(i/8), col=i%8;
    const x=54+col*148,y=78+row*150;
    out.push(`<g ${popStyle(i)}><rect x="${x}" y="${y}" width="128" height="128" rx="12" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>`);
    out.push(iconMarkup(name,x+44,y+22,40,theme.squares[3]));
    out.push(`<text x="${x+64}" y="${y+112}" text-anchor="middle" fill="${theme.text}" font-size="14" font-family="JetBrains Mono">${esc(name)}</text></g>`);
  });
  return out.join("");
}

async function stats(theme) {
  const values=[
    ["Commits",data.stats.commits],
    ["PRs",data.stats.pullRequests],
    ["Issues",data.stats.issues],
    ["Stars",data.stats.stars],
    ["Repos",data.stats.repositories]
  ];
  const max=Math.max(...values.map(v=>v[1]),1);
  const out=[`<text x="36" y="48" fill="${theme.text}" font-size="20" font-family="JetBrains Mono" font-weight="700">STATS</text>`];
  values.forEach((value,i)=>{
    const x=58+i*112;
    const normalized=Math.log10(value[1]+1)/Math.log10(max+1);
    const height=Math.max(18,normalized*220);
    for(let row=0;row<Math.ceil(height/18);row++){
      const yy=290-row*18;
      out.push(`<rect ${popStyle(i*20+row)} x="${x}" y="${yy}" width="74" height="14" rx="3" fill="${theme.squares[Math.min(4,row%5)]}"/>`);
    }
    out.push(`<text ${popStyle(i)} x="${x+37}" y="${286-height-9}" text-anchor="middle" fill="${theme.text}" font-size="18" font-family="JetBrains Mono">${value[1]}</text>`);
    out.push(`<text ${popStyle(i)} x="${x+37}" y="326" text-anchor="middle" fill="${theme.secondary}" font-size="13" font-family="JetBrains Mono">${value[0]}</text>`);
  });
  if(sample) out.push(`<text x="36" y="398" fill="${theme.secondary}" font-size="13" font-family="JetBrains Mono">Sample data</text>`);
  return out.join("");
}

async function languages(theme) {
  const langs=data.languages?.length?data.languages:[
    {name:"JavaScript",size:34,color:"#f1e05a"},
    {name:"TypeScript",size:26,color:"#3178c6"},
    {name:"Dart",size:20,color:"#00b4ab"},
    {name:"Java",size:12,color:"#b07219"},
    {name:"PHP",size:8,color:"#777bb4"}
  ];
  const total=langs.reduce((sum,lang)=>sum+lang.size,0)||1;
  let remaining=100;
  const cells=[];
  langs.forEach((lang,li)=>{
    const count=li===langs.length-1?remaining:Math.round(lang.size/total*100);
    remaining-=count;
    for(let n=0;n<count;n++) cells.push({lang,index:li});
  });
  const out = [`<text x="36" y="48" fill="${theme.text}" font-size="20" font-family="JetBrains Mono" font-weight="700">LANGUAGES</text>`];
  const cell = 22, gap = 4, step = cell + gap;
  const startX = 36, startY = 86;
  for (let i = 0; i < 100; i++) {
    const cx = startX + (i % 10) * step, cy = startY + Math.floor(i / 10) * step;
    const value = cells[i];
    const fill = value ? theme.squares[Math.min(4, 1 + value.index)] : theme.squares[0];
    out.push(`<rect ${popStyle(i)} x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="4" fill="${fill}"/>`);
  }
  const visibleLangs = langs.slice(0, 5);
  const gridHeight = 9 * step + cell;
  const rowStep = 40;
  const legendStartY = Math.round(startY + gridHeight / 2 - ((visibleLangs.length - 1) * rowStep) / 2 + 5);
  visibleLangs.forEach((lang, i) => {
    const y = legendStartY + i * rowStep;
    out.push(`<circle cx="316" cy="${y - 5}" r="6" fill="${theme.squares[Math.min(4, 1 + i)]}"/>`);
    out.push(`<text x="332" y="${y}" fill="${theme.text}" font-size="15" font-family="JetBrains Mono">${esc(lang.name)}</text>`);
    out.push(`<text x="594" y="${y}" text-anchor="end" fill="${theme.secondary}" font-size="15" font-family="JetBrains Mono">${Math.round(lang.size / total * 100)}%</text>`);
  });
  if(sample) out.push(`<text x="36" y="398" fill="${theme.secondary}" font-size="12" font-family="JetBrains Mono">Sample data</text>`);
  return out.join("");
}

async function streak(theme) {
  let days=data.calendar;
  if(!days.length){
    const rand=seededRandom(2026);
    days=[];
    const start=new Date("2025-12-16T00:00:00Z");
    for(let i=0;i<371;i++){
      const d=new Date(start); d.setUTCDate(start.getUTCDate()+i);
      days.push({date:d.toISOString().slice(0,10),contributionCount:(rand()%5===0?0:rand()%8),contributionLevel:"NONE"});
    }
  }
  const out=[`<text x="54" y="48" fill="${theme.text}" font-size="22" font-family="JetBrains Mono" font-weight="700">CONTRIBUTIONS</text>`];
  const weekCount=Math.ceil(days.length/7);
  const cell=11,gap=4,startX=54,startY=82;
  let streakSet=new Set();
  if(data.longestStreakStart&&data.longestStreakEnd){
    const first=Number(new Date(data.longestStreakStart));
    const last=Number(new Date(data.longestStreakEnd));
    for(const day of days){
      const time=Number(new Date(day.date));
      if(time>=first&&time<=last) streakSet.add(day.date);
    }
  }
  days.forEach((day,i)=>{
    const week=Math.floor(i/7),weekday=i%7;
    const level=day.contributionCount===0?0:Math.min(4,1+Math.ceil(Math.log2(day.contributionCount+1)));
    const fill=streakSet.has(day.date)?theme.squares[4]:theme.squares[level];
    const x=startX+week*(cell+gap),y=startY+weekday*(cell+gap);
    const delay=((week*0.01)+(weekday*0.02)).toFixed(3);
    out.push(`<rect class="pop" style="transform-box:fill-box;transform-origin:center;animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}"/>`);
  });
  const panelX=54+(weekCount*(cell+gap))+30;
  out.push(`<line x1="${panelX-18}" y1="82" x2="${panelX-18}" y2="290" stroke="${theme.border}" stroke-width="2"/>`);
  const metrics=[
    ["Total contributions",data.totalContributions],
    ["Current streak",`${data.currentStreak} days`],
    ["Longest streak",`${data.longestStreak} days`]
  ];
  const details=[`${days[0]?.date??""} - ${days.at(-1)?.date??""}`, "", `${data.longestStreakStart??""} - ${data.longestStreakEnd??""}`];
  metrics.forEach((metric,i)=>{
    const y=125+i*76;
    const textPop=`class="pop" style="transform-box:fill-box;transform-origin:left center;animation-delay:${(i*0.025).toFixed(3)}s"`;
    out.push(`<text ${textPop} x="${panelX}" y="${y}" fill="${theme.secondary}" font-size="16" font-family="JetBrains Mono">${metric[0]}</text>`);
    out.push(`<text ${textPop} x="${panelX}" y="${y+30}" fill="${theme.text}" font-size="27" font-family="JetBrains Mono" font-weight="700">${metric[1]}</text>`);
    if(details[i]) out.push(`<text ${textPop} x="${panelX}" y="${y+52}" fill="${theme.secondary}" font-size="12" font-family="JetBrains Mono">${details[i]}</text>`);
  });
  if(sample) out.push(`<text x="54" y="398" fill="${theme.secondary}" font-size="12" font-family="JetBrains Mono">Sample data</text>`);
  return out.join("");
}

async function projectHeading(theme){
  return `<text x="54" y="72" fill="${theme.text}" font-size="23" font-family="JetBrains Mono" font-weight="700">PROJECTS</text>
    <text x="54" y="108" fill="${theme.secondary}" font-size="16" font-family="JetBrains Mono">selected repositories / production-minded builds</text>`;
}

async function projectCard(project,index,theme){
  const out=[`<text x="36" y="48" fill="${theme.text}" font-size="21" font-family="JetBrains Mono" font-weight="700">${esc(project.name)}</text>`];
  out.push(`<text x="36" y="82" fill="${theme.secondary}" font-size="15" font-family="JetBrains Mono">${esc(project.description.slice(0,58))}</text>`);
  out.push(`<circle cx="42" cy="116" r="6" fill="${theme.squares[4]}"/>`);
  out.push(`<text x="58" y="122" fill="${theme.text}" font-size="14" font-family="JetBrains Mono">${esc(project.language)}</text>`);
  project.tags.forEach((tag,i)=>{
    const x=36+i*122,y=155;
    out.push(`<rect ${popStyle(index*10+i)} x="${x}" y="${y}" width="112" height="32" rx="8" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>`);
    out.push(`<text ${popStyle(index*10+i)} x="${x+56}" y="${y+21}" text-anchor="middle" fill="${theme.secondary}" font-size="13" font-family="JetBrains Mono">${esc(tag.slice(0,16))}</text>`);
  });
  out.push(`<text x="594" y="206" text-anchor="end" fill="${theme.squares[3]}" font-size="13" font-family="JetBrains Mono">OPEN REPOSITORY -></text>`);
  return out.join("");
}

async function linkCard(link,index,theme){
  const out=[];
  out.push(`<rect x="0" y="0" width="630" height="180" rx="18" fill="${theme.card}"/>`);
  out.push(iconMarkup(link.name,54,55,70,theme.squares[4]));
  out.push(`<text ${popStyle(index)} x="150" y="98" fill="${theme.text}" font-size="20" font-family="JetBrains Mono" font-weight="700">${esc(link.name)}</text>`);
  out.push(`<text ${popStyle(index)} x="150" y="126" fill="${theme.secondary}" font-size="13" font-family="JetBrains Mono">${link.name==="Email"?"EMAIL ME":"VISIT PROFILE ->"}</text>`);
  return out.join("");
}

async function footer(theme){
  const out=[
    `<text x="54" y="70" fill="${theme.text}" font-size="22" font-family="JetBrains Mono">git push origin main</text>`
  ];
  for(let i=0;i<36;i++){
    const x=54+i*31,y=115;
    out.push(`<rect ${popStyle(i)} x="${x}" y="${y}" width="23" height="23" rx="4" fill="${theme.squares[Math.min(4,1+Math.floor(i/9))]}"/>`);
  }
  out.push(`<text ${popStyle(40)} x="54" y="190" fill="${theme.squares[3]}" font-size="20" font-family="JetBrains Mono">Everything up-to-date</text>`);
  return out.join("");
}

await fs.mkdir(path.join(root,"profile/cards"),{recursive:true});

for(const themeName of ["light","dark"]){
  await renderCard("header",1280,420,themeName,header);
  await renderCard("about",1280,420,themeName,about);
  await renderCard("stack",1280,420,themeName,stack);
  await renderCard("stats",630,420,themeName,stats);
  await renderCard("languages",630,420,themeName,languages);
  await renderCard("streak",1280,420,themeName,streak);
  await renderCard("projects-heading",1280,150,themeName,projectHeading);
  for(let i=0;i<config.projects.length;i++){
    await renderCard(`project-${i+1}`,630,230,themeName,theme=>projectCard(config.projects[i],i,theme));
  }
  for(let i=0;i<config.links.length;i++){
    await renderCard(`link-${i+1}`,630,180,themeName,theme=>linkCard(config.links[i],i,theme));
  }
  await renderCard("footer",1280,220,themeName,footer);
}

function picture(name,alt,width="100%"){
  return `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg">\n  <img src="./profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}">\n</picture>`;
}

const lines=[];
lines.push(picture("header","Yahia, Full-Stack and Mobile Developer"));
lines.push("");
lines.push(picture("about","Git log of recent profile updates"));
lines.push("");
lines.push(picture("stack","Technology stack"));
lines.push("");
lines.push(`<table><tr><td width="49%" valign="top">${picture("stats","GitHub activity statistics","100%")}</td><td width="49%" valign="top">${picture("languages","Most-used programming languages","100%")}</td></tr></table>`);
lines.push("");
lines.push(picture("streak","One-year GitHub contribution graph and streak statistics"));
lines.push("");
lines.push(picture("projects-heading","Featured projects"));
lines.push("");
for(let i=0;i<4;i+=2){
  lines.push(`<table><tr><td width="49%" valign="top"><a href="${config.projects[i].url}">${picture(`project-${i+1}`,`${config.projects[i].name} project card`,"100%")}</a></td><td width="49%" valign="top"><a href="${config.projects[i+1].url}">${picture(`project-${i+2}`,`${config.projects[i+1].name} project card`,"100%")}</a></td></tr></table>`);
  lines.push("");
}
lines.push(`<table><tr>`);
for(let i=0;i<4;i++){
  lines.push(`<td width="23%" valign="top"><a href="${config.links[i].url}">${picture(`link-${i+1}`,`${config.links[i].name} profile link`,"100%")}</a></td>`);
}
lines.push(`</tr></table>`);
lines.push("");
lines.push(picture("footer","Git push update status"));
await fs.writeFile(path.join(root,"README.md"),lines.join("\n")+"\n");

await fs.mkdir(path.join(root,"preview"),{recursive:true});
const previewCards=[
  "header","about","stack","stats","languages","streak","projects-heading",
  "project-1","project-2","project-3","project-4",
  "link-1","link-2","link-3","link-4","footer"
];
const previewItems=previewCards.map(name=>`
  <section>
    <h2>${esc(name)}</h2>
    <div class="themes">
      <div><h3>Light</h3><img src="../profile/cards/${name}-light.svg" alt="${esc(name)} light preview"></div>
      <div><h3>Dark</h3><img src="../profile/cards/${name}-dark.svg" alt="${esc(name)} dark preview"></div>
    </div>
  </section>`).join("\n");
const previewHtml=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profile card preview</title>
<style>body{margin:0;background:#ddd;font-family:system-ui;color:#222}.wrap{width:1280px;max-width:calc(100% - 32px);margin:auto;padding:24px}section{margin:32px 0}.themes{display:grid;grid-template-columns:1fr 1fr;gap:16px}.themes img{width:100%;height:auto;border:1px solid #bbb}h3{margin:8px 0}</style>
</head><body><main class="wrap"><h1>Profile card preview</h1>${previewItems}</main></body></html>`;
await fs.writeFile(path.join(root,"preview/index.html"),previewHtml);
await fs.writeFile(path.join(root,"preview.html"),previewHtml.replaceAll("../profile/cards/","./profile/cards/"));

