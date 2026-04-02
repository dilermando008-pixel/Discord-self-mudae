export type ThemeId = "kirito" | "asuna" | "sinon" | "alice" | "yuuki" | "eugeo";

export interface CharacterTheme {
  id: ThemeId;
  name: string;
  title: string;
  description: string;
  image: string;
  // CSS HSL values (without hsl())
  primary: string;      // main color hsl values
  accent: string;       // accent color hsl values
  background: string;   // deep bg
  secondary: string;    // card bg
  border: string;       // border color
  // Visual extras
  glowColor: string;    // rgba for glow effects
  accentGlow: string;   // rgba for accent glow
  bgGradient: string;   // body background gradient
  particleColor: string; // floating particles color
  headerGlow: string;   // top header glow class
  sideGlow: string;     // side glow class
}

export const THEMES: Record<ThemeId, CharacterTheme> = {
  kirito: {
    id: "kirito",
    name: "Kirito",
    title: "O Jogador Solitário",
    description: "Kirito, o Black Swordsman. Dual Blades — a habilidade única de quem sobreviveu ao SAO.",
    image: "kirito.png",
    primary: "207 100% 55%",
    accent: "35 95% 56%",
    background: "222 40% 4%",
    secondary: "218 45% 13%",
    border: "218 45% 16%",
    glowColor: "rgba(0, 145, 234, 0.35)",
    accentGlow: "rgba(251, 146, 60, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(207 100% 55% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(35 95% 56% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(222 40% 4%) 0%, hsl(220 45% 3%) 100%)`,
    particleColor: "hsl(207 100% 55% / 0.4)",
    headerGlow: "bg-[hsl(207,100%,55%,0.10)]",
    sideGlow: "bg-[hsl(207,100%,55%,0.06)]",
  },
  asuna: {
    id: "asuna",
    name: "Asuna",
    title: "A Raio-Relâmpago",
    description: "Asuna Yuuki, vice-líder dos Knights of the Blood. A espada mais rápida de Aincrad.",
    image: "asuna.png",
    primary: "2 85% 58%",
    accent: "28 95% 58%",
    background: "10 35% 4%",
    secondary: "8 40% 10%",
    border: "6 40% 16%",
    glowColor: "rgba(220, 60, 60, 0.35)",
    accentGlow: "rgba(245, 130, 50, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(2 85% 58% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(28 95% 58% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(10 35% 4%) 0%, hsl(8 40% 3%) 100%)`,
    particleColor: "hsl(2 85% 58% / 0.4)",
    headerGlow: "bg-[hsl(2,85%,58%,0.10)]",
    sideGlow: "bg-[hsl(2,85%,58%,0.06)]",
  },
  sinon: {
    id: "sinon",
    name: "Sinon",
    title: "A Sniper do GGO",
    description: "Shino Asada, a sniper de elite do Gun Gale Online. Fria como o aço, precisa como uma bala.",
    image: "sinon.png",
    primary: "185 90% 46%",
    accent: "200 80% 65%",
    background: "195 40% 4%",
    secondary: "193 45% 11%",
    border: "192 40% 16%",
    glowColor: "rgba(0, 195, 200, 0.35)",
    accentGlow: "rgba(100, 190, 230, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(185 90% 46% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(200 80% 65% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(195 40% 4%) 0%, hsl(193 40% 3%) 100%)`,
    particleColor: "hsl(185 90% 46% / 0.4)",
    headerGlow: "bg-[hsl(185,90%,46%,0.10)]",
    sideGlow: "bg-[hsl(185,90%,46%,0.06)]",
  },
  alice: {
    id: "alice",
    name: "Alice",
    title: "Cavaleira da Integridade",
    description: "Alice Zuberg, a mais poderosa Cavaleira da Integridade. Portadora da Espada Dourada Divina.",
    image: "alice.png",
    primary: "45 95% 56%",
    accent: "55 100% 72%",
    background: "40 30% 4%",
    secondary: "42 35% 11%",
    border: "44 40% 16%",
    glowColor: "rgba(215, 175, 0, 0.35)",
    accentGlow: "rgba(240, 220, 80, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(45 95% 56% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(55 100% 72% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(40 30% 4%) 0%, hsl(42 30% 3%) 100%)`,
    particleColor: "hsl(45 95% 56% / 0.4)",
    headerGlow: "bg-[hsl(45,95%,56%,0.10)]",
    sideGlow: "bg-[hsl(45,95%,56%,0.06)]",
  },
  yuuki: {
    id: "yuuki",
    name: "Yuuki",
    title: "A Espada Absoluta",
    description: "Yuuki Konno, a Espada Absoluta. Invicta em 67 duelos. A guerreira mais forte de ALfheim.",
    image: "yuuki.png",
    primary: "272 82% 62%",
    accent: "290 90% 68%",
    background: "268 35% 4%",
    secondary: "270 40% 11%",
    border: "272 40% 16%",
    glowColor: "rgba(145, 75, 220, 0.35)",
    accentGlow: "rgba(180, 80, 240, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(272 82% 62% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(290 90% 68% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(268 35% 4%) 0%, hsl(270 35% 3%) 100%)`,
    particleColor: "hsl(272 82% 62% / 0.4)",
    headerGlow: "bg-[hsl(272,82%,62%,0.10)]",
    sideGlow: "bg-[hsl(272,82%,62%,0.06)]",
  },
  eugeo: {
    id: "eugeo",
    name: "Eugeo",
    title: "Cavaleiro da Rosa Azul",
    description: "Eugeo, portador da Espada Sagrada Rosa Azul. Cavaleiro da Integridade e o melhor amigo de Kirito.",
    image: "eugeo.png",
    primary: "200 92% 58%",
    accent: "190 80% 72%",
    background: "205 38% 4%",
    secondary: "203 42% 11%",
    border: "202 40% 16%",
    glowColor: "rgba(30, 175, 230, 0.35)",
    accentGlow: "rgba(100, 220, 240, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(200 92% 58% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(190 80% 72% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(205 38% 4%) 0%, hsl(203 38% 3%) 100%)`,
    particleColor: "hsl(200 92% 58% / 0.4)",
    headerGlow: "bg-[hsl(200,92%,58%,0.10)]",
    sideGlow: "bg-[hsl(200,92%,58%,0.06)]",
  },
};

export const THEME_ORDER: ThemeId[] = ["kirito", "asuna", "sinon", "alice", "yuuki", "eugeo"];

export function applyTheme(theme: CharacterTheme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme.id);
  root.style.setProperty("--primary", theme.primary);
  root.style.setProperty("--accent", theme.accent);
  root.style.setProperty("--background", theme.background);
  root.style.setProperty("--secondary", theme.secondary);
  root.style.setProperty("--border", theme.border);
  root.style.setProperty("--input", theme.secondary);
  root.style.setProperty("--ring", theme.primary);
  root.style.setProperty("--card", theme.secondary);
  root.style.setProperty("--muted", theme.secondary);
  document.body.style.backgroundImage = theme.bgGradient;
}
