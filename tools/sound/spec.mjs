/** Mỗi tên là một nhóm bản thu, lúc chơi chọn ngẫu nhiên một bản để không bị lặp.
 *  "bộ/tệp@bắt đầu+dài": cắt một đoạn; số ở đầu là âm lượng so với chuẩn. */
const zom = [1, 2, 3, 4, 5, 6, 10, 12, 15, 17, 18, 21].map((i) => `zom/zombie-${i}`)
export const SFX = {
  // Giao diện và nhịp trò chơi
  click: [0.45, 'skill/kenney-interface-click-001', 'skill/kenney-interface-select-001'],
  tick: [0.6, 'skill/kenney-interface-bong-001'],
  beep: [0.6, 'scifi/beep_01', 'scifi/beep_03'],
  ok: [0.6, 'skill/kenney-interface-confirmation-001'],
  go: [0.9, 'jing/jingles_HIT08'],
  win: [0.9, 'jing/jingles_SAX02', 'jing/jingles_SAX10', 'jing/jingles_STEEL02'],
  lose: [0.9, 'jing/jingles_SAX07', 'jing/jingles_PIZZA07'],
  down: [0.8, 'jing/jingles_PIZZA14', 'jing/jingles_PIZZA11'],
  heal: [0.6, 'jing/jingles_STEEL08', 'jing/jingles_STEEL09'],
  wave: [0.9, 'cc1/gong_01'],
  pickup: [0.6, 'rpgq/item_coins_01', 'rpg/handleCoins2', 'rpgq/item_coins_02+0.3'],
  item: [0.6, 'cc1/plop_02', 'skill/fs-258269-mouth-pop', 'skill/fs-447910-plop'],
  heart: [1, 'heart/slow@0+0.35'],
  // Súng, nổ, năng lượng
  pistol: [0.8, 'gun/cz@0.08+0.55', 'gun/cz@2.05+0.6', 'gun/cz@5+0.6'],
  smg: [0.6, 'bang/shot_02', 'cc1/shot_01', 'cc1/shot_02', 'bang/shot_03'],
  rifle: [0.9, 'gun/mosin@0.38+0.8', 'gun/mosin@3.78+0.8', 'gun/sks@0.28+0.7'],
  shotgun: [1.05, 'gun/shotty'],
  rack: [0.75, 'reload/cock'],
  shell: [0.45, 'fall/bfh1_metal_falling_03', 'fall/bfh1_metal_falling_04', 'cc2/metal_06'],
  empty: [0.5, 'rpg/metalLatch', 'cc1/switch_02'],
  lock: [0.6, 'rpgq/lock_01', 'rpg/metalClick'],
  boom: [1.1, 'bang/bang_04', 'bang/bang_09', 'bang/cannon_02', 'skill/kenney-sci-lowfrequency-explosion-001', 'bang/bang_01'],
  launch: [0.7, 'bang/cannon_05', 'bang/fw_02+0.6'],
  zap: [0.6, 'dig/laser8+0.45', 'dig/laser9+0.45', 'dig/laser7+0.45'],
  flame: [0.5, 'rpgq/spell_fire_05@0.1+0.4', 'rpgq/spell_fire_04@0.1+0.4', 'rpgq/spell_fire_06@0.05+0.4'],
  boost: [0.7, 'rpgq/spell_fire_02', 'rpgq/spell_fire_06'],
  shield: [0.6, 'wm/metal_spring_01', 'rpgq/item_gem_04'],
  saw: [0.6, 'cc1/machine_02', 'wm/tools_10'],
  // Va chạm và chuyển động
  hit: [0.8, 'fall/bfh1_hit_07', 'fall/bfh1_hit_06', 'fall/bfh1_hit_02', 'skill/kenney-impact-impactpunch-heavy-000+0.35', 'skill/kenney-impact-impactpunch-heavy-001+0.35', 'cc1/hit_04'],
  hurt: [0.6, 'beast/hurt_01', 'beast/hurt_03', 'beast/hurt_05', 'rpgq/creature_hurt_02'],
  spin: [0.55, 'skill/fs-127197-fast-simple-chop-5-aif', 'skill/fs830856', 'skill/fs393811', 'skill/fs-786514-swoosh-v2'],
  jump: [0.35, 'dig/phaseJump2', 'dig/phaseJump1'],
  land: [0.5, 'cc2/footstep_wood_02', 'rpg/footstep06', 'cc2/wood_hit_02', 'rpg/footstep05'],
  boing: [0.6, 'cc1/spring_01+0.5', 'cc1/spring_02+0.5', 'cc1/spring_07'],
  ball: [0.6, 'rpgq/item_stone_02', 'cc2/wood_04', 'fall/bfh1_hit_09'],
  rail: [0.5, 'wm/wood_hit_05', 'cc2/footstep_wood_03', 'fall/bfh1_wood_hit_01'],
  cue: [0.5, 'wm/wood_hit_06', 'rpgq/wood_02', 'rpgq/wood_05'],
  pot: [0.7, 'casino/die-throw-2', 'casino/die-throw-3', 'wm/wood_misc_06'],
  wood: [0.8, 'wm/wood_breaking_01', 'fall/bfh1_wood_breaking_03', 'fall/bfh1_wood_breaking_04', 'wm/wood_falling_01'],
  brick: [0.7, 'fall/bfh1_rock_breaking_01', 'fall/bfh1_rock_breaking_03', 'fall/bfh1_rock_falling_08'],
  glass: [0.7, 'fall/bfh1_glass_breaking_01', 'fall/bfh1_glass_breaking_02', 'fall/bfh1_glass_breaking_05'],
  metal: [0.6, 'fall/bfh1_metal_hit_03', 'fall/bfh1_metal_hit_05', 'cc2/metal_hit_01'],
  // Nước, quái, ăn uống
  splat: [0.6, 'water/slime_03', 'water/slime_05', 'water/slime_08', 'water/slime_13'],
  splash: [0.7, 'water/splash_02', 'water/splash_03', 'water/splash_08', 'water/splash_12', 'water/splash_14'],
  drop: [0.5, 'water/bubble_02', 'water/splash_09', 'water/splash_10'],
  groan: [0.7, ...zom],
  roar: [1, 'rpgq/creature_roar_02', 'rpgq/creature_roar_03', 'beast/monster_07'],
  eat: [0.6, 'beast/eat_01', 'beast/eat_02', 'beast/eat_04'],
  // Bàn cờ, bài
  card: [0.6, 'casino/card-slide-4', 'casino/card-slide-6', 'casino/card-place-2', 'casino/card-place-3', 'casino/card-place-4', 'casino/card-slide-7'],
  deal: [0.7, 'casino/card-shuffle@0+0.9', 'casino/card-shuffle@0.95+0.9', 'casino/cards-pack-take-out-2'],
  chips: [0.6, 'casino/chips-handle-4', 'casino/chips-stack-3', 'casino/chips-handle-6'],
  dice: [0.8, 'casino/dice-throw-1', 'casino/dice-throw-3', 'casino/dice-throw-2'],
  shake: [0.7, 'casino/dice-shake-1+0.8', 'casino/dice-shake-2+0.8'],
  stone: [0.7, 'wm/wood_hammer_02', 'casino/die-throw-4', 'casino/die-throw-1'],
  pencil: [0.6, 'wm/misc_11', 'rpgq/book_01+0.3', 'cc1/noise_01'],
  rub: [0.7, 'rpg/cloth1', 'cc1/paper_01', 'cc1/paper_03'],
  kick: [0.75, 'skill/kenney-impact-impactpunch-heavy-000+0.25', 'skill/kenney-impact-impactpunch-heavy-001+0.25', 'cc2/wood_hit_02'],
  // Khán giả
  crowd: [0.75, 'crowd/shout@4+3', 'crowd/shout@13+3'],
  clap: [0.8, 'crowd/church@20+3', 'crowd/clap@0.7+3'],
  ooh: [0.7, 'crowd/ooo'],
  // Bếp
  chop: [0.7, 'rpg/chop', 'wm/wood_hit_04', 'wm/wood_slam_01'],
  dish: [0.6, 'cc1/dishes_01', 'cc1/dishes_02', 'cc1/dishes_04'],
  bell: [0.7, 'cc1/bell_01'],
}
/** Máy xe chạy vòng. */
export const ENGINE = 'eng/loop_3_0'
/** Nhạc nền: tệp nguồn, đoạn dùng. */
export const MUSIC = {
  lobby: 'menu.wav', race: 'rocky.ogg', action: 'rock.mp3', funk: 'funk.mp3', lounge: 'swing.ogg', garden: 'town.mp3', happy: 'happy.mp3',
  works: 'bamboo.ogg', night: 'flute.mp3', horror: 'horror.ogg', tense: 'insist.ogg', boss: 'boss.wav', court: 'oriental.mp3', arcade: 'fast.ogg',
}
