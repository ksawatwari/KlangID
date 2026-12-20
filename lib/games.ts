// คลังเกม: เฟสถัดไปย้ายขึ้น Firestore collection `games` ได้ (1 เอกสาร = 1 เกม พร้อม genre)
export const OTHER_GAME = 'อื่นๆ (ระบุชื่อเกมเอง)';
const g = (genre: string, names: string) => ({ genre, games: names.split('|') });
export const GAME_CATALOG = [
  g('FPS / Shooter', 'Valorant|CS2 (Counter-Strike 2)|Apex Legends|Overwatch 2|Call of Duty: Mobile|PUBG / PUBG Mobile|Point Blank|Rainbow Six Siege|Delta Force'),
  g('MOBA', 'RoV (Arena of Valor)|League of Legends|Mobile Legends: Bang Bang (MLBB)|Dota 2|Honor of Kings (HoK)|Wild Rift'),
  g('RPG / Open World / Gacha', 'Genshin Impact|Honkai: Star Rail|Zenless Zone Zero (ZZZ)|Wuthering Waves|Punishing: Gray Raven|Arknights|Arknights: Endfield|Fate/Grand Order|Blue Archive|Nikke|Brown Dust 2|Solo Leveling: Arise|Tower of Fantasy|Ragnarok Online|Ragnarok Origin|Ragnarok M|MapleStory'),
  g('Battle Royale / Survival / Sandbox', 'Free Fire|Fortnite|Roblox|Minecraft|Rust|Dead by Daylight'),
  g('Sports / Racing / Casual / อื่นๆ', 'FC Online (FIFA)|eFootball|Cookie Run|Identity V|Brawl Stars|Clash Royale|Clash of Clans|Steam Account (รวมเกม)'),
];
export const ALL_GAMES: string[] = GAME_CATALOG.flatMap((c) => c.games);
