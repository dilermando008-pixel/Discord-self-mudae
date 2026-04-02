export type ThemeId = "kirito" | "asuna" | "sinon" | "alice" | "yuuki" | "eugeo" | "arisu" | "delta" | "maomao";

export interface CharacterTheme {
  id: ThemeId;
  name: string;
  title: string;
  description: string;
  image: string;
  // CSS HSL values (without hsl())
  primary: string;
  accent: string;
  background: string;
  secondary: string;
  border: string;
  // Visual extras
  glowColor: string;
  accentGlow: string;
  bgGradient: string;
  particleColor: string;
  headerGlow: string;
  sideGlow: string;
}

export const THEMES: Record<ThemeId, CharacterTheme> = {
  kirito: {
    id: "kirito",
    name: "Kirito",
    title: "O Espadachim Negro",
    description: "Kirigaya Kazuto, o Black Swordsman. Dual Blades — a habilidade única de quem sobreviveu ao SAO.",
    image: "kirito.png",
    primary: "220 10% 82%",
    accent: "220 18% 55%",
    background: "220 18% 3%",
    secondary: "220 15% 9%",
    border: "220 12% 14%",
    glowColor: "rgba(190, 200, 220, 0.30)",
    accentGlow: "rgba(130, 150, 190, 0.25)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(220 10% 82% / 0.08) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(220 18% 55% / 0.05) 0%, transparent 60%),
      linear-gradient(180deg, hsl(220 18% 3%) 0%, hsl(218 20% 2%) 100%)`,
    particleColor: "hsl(220 10% 82% / 0.35)",
    headerGlow: "bg-[hsl(220,10%,82%,0.08)]",
    sideGlow: "bg-[hsl(220,10%,82%,0.04)]",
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
    primary: "210 88% 60%",
    accent: "195 80% 72%",
    background: "215 38% 4%",
    secondary: "212 42% 11%",
    border: "210 40% 16%",
    glowColor: "rgba(40, 150, 240, 0.35)",
    accentGlow: "rgba(100, 220, 240, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(210 88% 60% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(195 80% 72% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(215 38% 4%) 0%, hsl(213 38% 3%) 100%)`,
    particleColor: "hsl(210 88% 60% / 0.4)",
    headerGlow: "bg-[hsl(210,88%,60%,0.10)]",
    sideGlow: "bg-[hsl(210,88%,60%,0.06)]",
  },
  arisu: {
    id: "arisu",
    name: "Arisu",
    title: "A Rainha do Tabuleiro",
    description: "Arisu Sakayanagi, gênia de classe A e filha do presidente do conselho. Fria, calculista e sempre um passo à frente.",
    image: "arisu.png",
    primary: "340 72% 62%",
    accent: "32 82% 62%",
    background: "340 25% 3%",
    secondary: "338 28% 9%",
    border: "336 30% 15%",
    glowColor: "rgba(210, 55, 100, 0.35)",
    accentGlow: "rgba(230, 140, 60, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(340 72% 62% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(32 82% 62% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(340 25% 3%) 0%, hsl(338 28% 2%) 100%)`,
    particleColor: "hsl(340 72% 62% / 0.4)",
    headerGlow: "bg-[hsl(340,72%,62%,0.10)]",
    sideGlow: "bg-[hsl(340,72%,62%,0.06)]",
  },
  delta: {
    id: "delta",
    name: "Delta",
    title: "A Fera das Sombras",
    description: "Delta, terceira das Sete Sombras de Shadow Garden. Feroz como uma loba, olhos violeta e garra dourada — letal acima de tudo.",
    image: "delta.png",
    primary: "265 72% 65%",
    accent: "44 88% 54%",
    background: "262 22% 3%",
    secondary: "263 25% 9%",
    border: "264 28% 14%",
    glowColor: "rgba(130, 70, 220, 0.35)",
    accentGlow: "rgba(210, 165, 40, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(265 72% 65% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(44 88% 54% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(262 22% 3%) 0%, hsl(260 24% 2%) 100%)`,
    particleColor: "hsl(265 72% 65% / 0.4)",
    headerGlow: "bg-[hsl(265,72%,65%,0.10)]",
    sideGlow: "bg-[hsl(265,72%,65%,0.06)]",
  },
  maomao: {
    id: "maomao",
    name: "Maomao",
    title: "A Farmacêutica da Corte",
    description: "Maomao, a apotecária curiosa da corte imperial. Dança sob o céu estrelado com segredos que só ela conhece.",
    image: "maomao.png",
    primary: "318 62% 62%",
    accent: "248 58% 68%",
    background: "248 30% 4%",
    secondary: "250 32% 10%",
    border: "252 35% 15%",
    glowColor: "rgba(200, 75, 155, 0.35)",
    accentGlow: "rgba(120, 100, 220, 0.3)",
    bgGradient: `radial-gradient(ellipse 80% 40% at 50% -5%, hsl(318 62% 62% / 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 50% 30% at 100% 100%, hsl(248 58% 68% / 0.06) 0%, transparent 60%),
      linear-gradient(180deg, hsl(248 30% 4%) 0%, hsl(246 32% 3%) 100%)`,
    particleColor: "hsl(318 62% 62% / 0.4)",
    headerGlow: "bg-[hsl(318,62%,62%,0.10)]",
    sideGlow: "bg-[hsl(318,62%,62%,0.06)]",
  },
};

export const THEME_ORDER: ThemeId[] = ["kirito", "asuna", "sinon", "alice", "yuuki", "eugeo", "arisu", "delta", "maomao"];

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
